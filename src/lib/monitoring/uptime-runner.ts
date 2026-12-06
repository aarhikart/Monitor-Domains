import {
  SchedulerLock,
  Website,
  WebsiteMonitoringHistory,
  WebsiteOutage,
} from "@/lib/db/models";
import type { IWebsite, WebsiteStatus } from "@/lib/db/models/Website";
import type { CheckOutcome } from "@/lib/db/models/WebsiteMonitoringHistory";
import { dispatchNotification } from "@/lib/notifications/dispatcher";
import { assertSafePublicUrl, resolveAndVerifyPublicHost } from "@/lib/security/ssrf";
import {
  computeNextScheduledCheckAt,
  isCheckAllowedNow,
} from "./schedule";

interface ProbeResult {
  outcome: CheckOutcome;
  responseTimeMs: number;
  httpStatus: number | null;
  errorMessage: string | null;
}

function formatDuration(totalSeconds: number): string {
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  if (mins < 60) return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins > 0 ? `${hrs}h ${remMins}m` : `${hrs}h`;
}

function formatCheckTime(date: Date): string {
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "UTC",
  }) + " UTC";
}

async function singleHttpProbe(
  rawUrl: string,
  slowThresholdMs: number
): Promise<ProbeResult> {
  const start = Date.now();
  let currentUrl = rawUrl;

  try {
    for (let hops = 0; hops <= 3; hops += 1) {
      const parsed = await assertSafePublicUrl(currentUrl);
      await resolveAndVerifyPublicHost(parsed.hostname);

      const response = await fetch(parsed.toString(), {
        method: "GET",
        redirect: "manual",
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
        headers: {
          "User-Agent": "Sitevo-UptimeMonitor/1.0",
          Accept: "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
        },
      });

      // Cancel body immediately to conserve memory & bandwidth
      await response.body?.cancel().catch(() => {});

      const elapsed = Date.now() - start;

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get("location");
        if (location && hops < 3) {
          currentUrl = new URL(location, parsed).toString();
          continue;
        }
        return {
          outcome: elapsed > slowThresholdMs ? "slow" : "online",
          responseTimeMs: elapsed,
          httpStatus: response.status,
          errorMessage: null,
        };
      }

      if (response.status >= 200 && response.status < 400) {
        return {
          outcome: elapsed > slowThresholdMs ? "slow" : "online",
          responseTimeMs: elapsed,
          httpStatus: response.status,
          errorMessage: null,
        };
      }

      return {
        outcome: "http_error",
        responseTimeMs: elapsed,
        httpStatus: response.status,
        errorMessage: `HTTP ${response.status} ${response.statusText || "Error"}`.trim(),
      };
    }

    return {
      outcome: "http_error",
      responseTimeMs: Date.now() - start,
      httpStatus: 310,
      errorMessage: "Too many redirects",
    };
  } catch (err) {
    const elapsed = Date.now() - start;
    const message = err instanceof Error ? err.message : "Connection failed";
    const isTimeout =
      message.toLowerCase().includes("timeout") ||
      message.toLowerCase().includes("aborted") ||
      (err instanceof Error && err.name === "TimeoutError");

    return {
      outcome: isTimeout ? "timeout" : "unreachable",
      responseTimeMs: elapsed,
      httpStatus: null,
      errorMessage: isTimeout ? "Connection timed out after 10s" : message,
    };
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function checkWebsiteNow(website: IWebsite): Promise<IWebsite> {
  const now = new Date();
  let probe = await singleHttpProbe(website.url, website.slowThresholdMs);
  let confirmed = true;

  // Retry confirmation mechanism: never fail on a single transient error
  if (
    probe.outcome === "http_error" ||
    probe.outcome === "timeout" ||
    probe.outcome === "unreachable"
  ) {
    await sleep(1500);
    const retryProbe = await singleHttpProbe(website.url, website.slowThresholdMs);
    if (retryProbe.outcome === "online" || retryProbe.outcome === "slow") {
      probe = retryProbe;
      confirmed = false; // First glitch was transient
    } else {
      probe = retryProbe;
    }
  }

  const isHealthy = probe.outcome === "online" || probe.outcome === "slow";

  await WebsiteMonitoringHistory.create({
    userId: website.userId,
    websiteId: website._id,
    checkedAt: now,
    status: probe.outcome,
    responseTimeMs: probe.responseTimeMs,
    httpStatus: probe.httpStatus,
    errorMessage: probe.errorMessage,
    confirmed,
  });

  website.lastCheckedAt = now;
  website.lastResponseTimeMs = probe.responseTimeMs;
  website.lastHttpStatus = probe.httpStatus;

  const hostname = (() => {
    try {
      return new URL(website.url).hostname;
    } catch {
      return website.url;
    }
  })();

  if (isHealthy) {
    website.consecutiveFailures = 0;
    website.lastSuccessfulCheckAt = now;
    website.lastError = null;
    website.status = probe.outcome === "slow" ? "slow" : "online";
    website.nextCheckAt = computeNextScheduledCheckAt(
      website.intervalMinutes,
      website.schedule,
      now
    );

    // Close any ongoing outage and send recovery alert
    if (website.currentOutageId) {
      const outage = await WebsiteOutage.findById(website.currentOutageId);
      if (outage && outage.isOngoing) {
        const durationSeconds = Math.max(
          1,
          Math.round((now.getTime() - outage.startedAt.getTime()) / 1000)
        );
        outage.endedAt = now;
        outage.durationSeconds = durationSeconds;
        outage.isOngoing = false;

        if (!outage.recoveryAlertSent) {
          const durationText = formatDuration(durationSeconds);
          const msg = `Your website ${hostname} is back online.`;
          await dispatchNotification({
            userId: website.userId,
            type: "website_recovery",
            title: `Website Back Online: ${website.name}`,
            message: msg,
            dedupeKey: `website_recovery:${outage._id.toString()}`,
            relatedWebsiteId: website._id,
            emailSubject: `Recovered: ${website.name} (${hostname}) is back online`,
            emailBadge: "Recovered",
            emailBadgeColor: "#059669",
            emailBodyHtml: `
              <p style="margin:0 0 14px 0;font-size:15px;line-height:1.6;color:#4B4660;">${msg}</p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F8F7FC;border-radius:14px;padding:16px;">
                <tr><td style="padding:4px 0;font-size:13px;color:#7D7993;">Website</td><td align="right" style="padding:4px 0;font-size:13px;font-weight:700;color:#1B1630;">${website.url}</td></tr>
                <tr><td style="padding:4px 0;font-size:13px;color:#7D7993;">Downtime Duration</td><td align="right" style="padding:4px 0;font-size:13px;font-weight:700;color:#059669;">${durationText}</td></tr>
                <tr><td style="padding:4px 0;font-size:13px;color:#7D7993;">Response Time</td><td align="right" style="padding:4px 0;font-size:13px;font-weight:700;color:#1B1630;">${probe.responseTimeMs} ms</td></tr>
              </table>
            `,
            pushUrl: `/websites/${website._id.toString()}`,
            metadata: {
              websiteName: website.name,
              url: website.url,
              durationSeconds,
              durationText,
              checkedAt: now,
            },
          });
          outage.recoveryAlertSent = true;
        }
        await outage.save();
      }
      website.currentOutageId = null;
    }

    await website.save();
    return website;
  }

  // Failure path (confirmed twice in-cycle)
  website.consecutiveFailures += 1;
  website.lastFailedCheckAt = now;
  website.lastError = probe.errorMessage || "Check failed";

  // Require 2 consecutive failed check cycles to avoid false outage alerts,
  // and schedule fast 1-minute recheck after the 1st failed cycle
  if (website.consecutiveFailures < 2 && !website.currentOutageId) {
    website.status = probe.outcome === "http_error" ? "error" : "down";
    website.nextCheckAt = new Date(now.getTime() + 60 * 1000);
    await website.save();
    return website;
  }

  const nextStatus: WebsiteStatus = probe.outcome === "http_error" ? "error" : "down";
  website.status = nextStatus;
  website.nextCheckAt = computeNextScheduledCheckAt(
    website.intervalMinutes,
    website.schedule,
    now
  );

  if (!website.currentOutageId) {
    const outage = await WebsiteOutage.create({
      userId: website.userId,
      websiteId: website._id,
      websiteName: website.name,
      websiteUrl: website.url,
      startedAt: now,
      isOngoing: true,
      reason: probe.errorMessage || probe.outcome,
      downAlertSent: false,
      recoveryAlertSent: false,
    });

    website.currentOutageId = outage._id;

    const checkedStr = formatCheckTime(now);
    const msg = `Your website ${hostname} is currently down. Last checked at ${checkedStr}.`;

    await dispatchNotification({
      userId: website.userId,
      type: "website_down",
      title: `Website Down: ${website.name}`,
      message: msg,
      dedupeKey: `website_down:${outage._id.toString()}`,
      relatedWebsiteId: website._id,
      emailSubject: `Alert: ${website.name} (${hostname}) is down`,
      emailBadge: "Downtime Alert",
      emailBadgeColor: "#DC2626",
      emailBodyHtml: `
        <p style="margin:0 0 14px 0;font-size:15px;line-height:1.6;color:#4B4660;">${msg}</p>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F8F7FC;border-radius:14px;padding:16px;">
          <tr><td style="padding:4px 0;font-size:13px;color:#7D7993;">Website</td><td align="right" style="padding:4px 0;font-size:13px;font-weight:700;color:#1B1630;">${website.url}</td></tr>
          <tr><td style="padding:4px 0;font-size:13px;color:#7D7993;">Reason</td><td align="right" style="padding:4px 0;font-size:13px;font-weight:700;color:#DC2626;">${probe.errorMessage || probe.outcome}</td></tr>
          <tr><td style="padding:4px 0;font-size:13px;color:#7D7993;">Last Checked</td><td align="right" style="padding:4px 0;font-size:13px;font-weight:700;color:#1B1630;">${checkedStr}</td></tr>
        </table>
      `,
      pushUrl: `/websites/${website._id.toString()}`,
      metadata: {
        websiteName: website.name,
        url: website.url,
        httpStatus: probe.httpStatus,
        errorMessage: probe.errorMessage,
        checkedAt: now,
      },
    });

    outage.downAlertSent = true;
    await outage.save();
  }

  await website.save();
  return website;
}

export async function runDueWebsiteChecks(): Promise<{
  checked: number;
  failed: number;
}> {
  const now = new Date();
  const lockExpiry = new Date(now.getTime() + 55 * 1000);

  const lock = await SchedulerLock.findOneAndUpdate(
    {
      key: "uptime_runner",
      $or: [{ lockedUntil: { $lte: now } }, { lockedUntil: { $exists: false } }],
    },
    { $set: { lockedUntil: lockExpiry, lastRunAt: now } },
    { upsert: true, new: true }
  ).catch(() => null);

  if (!lock) {
    return { checked: 0, failed: 0 };
  }

  let checked = 0;
  let failed = 0;

  try {
    const dueWebsites = await Website.find({
      monitoringEnabled: true,
      nextCheckAt: { $lte: now },
    })
      .sort({ nextCheckAt: 1 })
      .limit(25);

    const runnableWebsites: IWebsite[] = [];
    for (const site of dueWebsites) {
      if (!isCheckAllowedNow(site.schedule, now)) {
        site.nextCheckAt = computeNextScheduledCheckAt(
          site.intervalMinutes,
          site.schedule,
          now
        );
        await site.save();
        continue;
      }
      runnableWebsites.push(site);
    }

    // Run checks with bounded concurrency (5 at a time)
    const batchSize = 5;
    for (let i = 0; i < runnableWebsites.length; i += batchSize) {
      const batch = runnableWebsites.slice(i, i + batchSize);
      const results = await Promise.allSettled(
        batch.map((site) => checkWebsiteNow(site))
      );
      for (const r of results) {
        checked += 1;
        if (r.status === "rejected") failed += 1;
      }
    }

    await SchedulerLock.updateOne(
      { key: "uptime_runner" },
      {
        $set: {
          lockedUntil: new Date(),
          lastSummary: `checked=${checked}, failed=${failed}`,
        },
      }
    );
  } catch (err) {
    await SchedulerLock.updateOne(
      { key: "uptime_runner" },
      { $set: { lockedUntil: new Date() } }
    );
    throw err;
  }

  return { checked, failed };
}
