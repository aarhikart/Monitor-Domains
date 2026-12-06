import { Domain, DomainExpirationRecord, SchedulerLock } from "@/lib/db/models";
import type { IDomain } from "@/lib/db/models/Domain";
import { dispatchNotification } from "@/lib/notifications/dispatcher";
import {
  computeDaysRemaining,
  computeDomainStatus,
  computeNextReminderAt,
  lookupDomainRegistration,
  toUtcDateKey,
} from "./domain-lookup";

export async function checkAndSendDomainReminder(domain: IDomain): Promise<boolean> {
  if (!domain.expirationDate) return false;

  const daysRemaining = computeDaysRemaining(domain.expirationDate);
  if (daysRemaining === null) return false;

  // Trigger exactly 3 days before expiration (or catch up if between 1-3 days and missed?
  // Requirement: "Send an expiration reminder exactly 3 days before the domain's expiration date."
  // Using daysRemaining === 3 matches exact 3-day reminder, and dedupeKey prevents duplicates!)
  if (daysRemaining !== 3) {
    return false;
  }

  const expiryKey = toUtcDateKey(new Date(domain.expirationDate));
  if (domain.reminderSentForExpiryDate === expiryKey) {
    return false;
  }

  const formattedExpiry = new Date(domain.expirationDate).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

  const message = `Your domain ${domain.domainName} will expire in 3 days. Please renew it before expiration.`;
  const dedupeKey = `domain_exp:${domain._id.toString()}:${expiryKey}:3d`;

  const result = await dispatchNotification({
    userId: domain.userId,
    type: "domain_expiration",
    title: `Domain Expiring Soon: ${domain.domainName}`,
    message,
    dedupeKey,
    relatedDomainId: domain._id,
    emailSubject: `Reminder: ${domain.domainName} expires in 3 days (${formattedExpiry})`,
    emailBadge: "3-Day Expiration Alert",
    emailBadgeColor: "#D97706",
    emailBodyHtml: `
      <p style="margin:0 0 14px 0;font-size:15px;line-height:1.6;color:#4B4660;">${message}</p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F8F7FC;border-radius:14px;padding:16px;">
        <tr><td style="padding:4px 0;font-size:13px;color:#7D7993;">Domain</td><td align="right" style="padding:4px 0;font-size:13px;font-weight:700;color:#1B1630;">${domain.domainName}</td></tr>
        <tr><td style="padding:4px 0;font-size:13px;color:#7D7993;">Expiration Date</td><td align="right" style="padding:4px 0;font-size:13px;font-weight:700;color:#1B1630;">${formattedExpiry}</td></tr>
        <tr><td style="padding:4px 0;font-size:13px;color:#7D7993;">Days Remaining</td><td align="right" style="padding:4px 0;font-size:13px;font-weight:700;color:#D97706;">3 days</td></tr>
      </table>
    `,
    pushUrl: `/domains?highlight=${domain._id.toString()}`,
    metadata: {
      domainName: domain.domainName,
      expirationDate: domain.expirationDate,
      formattedExpiry,
      daysRemaining: 3,
    },
  });

  domain.reminderSentForExpiryDate = expiryKey;
  await domain.save();

  return result.created;
}

export async function refreshDomainRecord(domain: IDomain): Promise<IDomain> {
  const now = new Date();
  const lookup = await lookupDomainRegistration(domain.domainName);

  if (lookup.found && lookup.expirationDate) {
    const newExpiryKey = toUtcDateKey(lookup.expirationDate);
    const oldExpiryKey = domain.expirationDate
      ? toUtcDateKey(new Date(domain.expirationDate))
      : null;

    domain.expirationDate = lookup.expirationDate;
    domain.registrationDate = lookup.registrationDate ?? domain.registrationDate;
    if (lookup.registrar) domain.registrar = lookup.registrar;
    domain.expirationSource = lookup.source;
    domain.needsManualExpiration = false;
    domain.lastCheckError = null;
    domain.nextReminderAt = computeNextReminderAt(lookup.expirationDate);

    if (oldExpiryKey && oldExpiryKey !== newExpiryKey) {
      domain.reminderSentForExpiryDate = null;
    }
  } else {
    // Only mark manual_required if user has not already supplied a manual date
    if (!domain.expirationDate) {
      domain.needsManualExpiration = true;
      domain.expirationSource = "manual";
      domain.lastCheckError = lookup.message;
    } else {
      domain.lastCheckError = lookup.message;
    }
  }

  domain.lastCheckedAt = now;
  domain.status = computeDomainStatus(domain.expirationDate, domain.needsManualExpiration);
  await domain.save();

  await DomainExpirationRecord.create({
    userId: domain.userId,
    domainId: domain._id,
    domainName: domain.domainName,
    detectedExpirationDate: lookup.expirationDate,
    registrationDate: lookup.registrationDate,
    registrar: lookup.registrar,
    source: lookup.source,
    status: lookup.found ? "detected" : "manual_required",
    message: lookup.message,
    checkedAt: now,
  });

  await checkAndSendDomainReminder(domain);
  return domain;
}

export async function runDomainExpirationCycle(): Promise<{
  refreshed: number;
  remindersSent: number;
  statusUpdated: number;
}> {
  const now = new Date();
  const lockExpiry = new Date(now.getTime() + 4 * 60 * 1000);

  const lock = await SchedulerLock.findOneAndUpdate(
    {
      key: "domain_runner",
      $or: [{ lockedUntil: { $lte: now } }, { lockedUntil: { $exists: false } }],
    },
    { $set: { lockedUntil: lockExpiry, lastRunAt: now } },
    { upsert: true, new: true }
  ).catch(() => null);

  if (!lock) {
    return { refreshed: 0, remindersSent: 0, statusUpdated: 0 };
  }

  let refreshed = 0;
  let remindersSent = 0;
  let statusUpdated = 0;

  try {
    // 1. Refresh up to 15 auto-detected domains not checked in the last 24h
    const staleThreshold = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const staleDomains = await Domain.find({
      expirationSource: { $ne: "manual" },
      $or: [{ lastCheckedAt: null }, { lastCheckedAt: { $lte: staleThreshold } }],
    })
      .sort({ lastCheckedAt: 1 })
      .limit(15);

    for (const d of staleDomains) {
      await refreshDomainRecord(d);
      refreshed += 1;
    }

    // 2. Recompute statuses and check 3-day reminders across all domains with expiration dates
    const domainsWithExpiry = await Domain.find({
      expirationDate: { $ne: null },
    });

    for (const d of domainsWithExpiry) {
      const nextStatus = computeDomainStatus(d.expirationDate, d.needsManualExpiration);
      if (d.status !== nextStatus) {
        d.status = nextStatus;
        await d.save();
        statusUpdated += 1;
      }
      const sent = await checkAndSendDomainReminder(d);
      if (sent) remindersSent += 1;
    }

    await SchedulerLock.updateOne(
      { key: "domain_runner" },
      {
        $set: {
          lockedUntil: new Date(),
          lastSummary: `refreshed=${refreshed}, reminders=${remindersSent}, statusUpdated=${statusUpdated}`,
        },
      }
    );
  } catch (err) {
    await SchedulerLock.updateOne(
      { key: "domain_runner" },
      { $set: { lockedUntil: new Date() } }
    );
    throw err;
  }

  return { refreshed, remindersSent, statusUpdated };
}
