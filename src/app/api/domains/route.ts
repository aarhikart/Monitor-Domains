import { NextRequest } from "next/server";
import { connectDB } from "@/lib/db/connect";
import { Domain, DomainExpirationRecord } from "@/lib/db/models";
import type { IDomain } from "@/lib/db/models";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { domainCreateSchema } from "@/lib/security/validation";
import { isValidDomainName, normalizeDomainName } from "@/lib/security/ssrf";
import {
  computeDaysRemaining,
  computeDomainStatus,
  computeNextReminderAt,
  lookupDomainRegistration,
  toUtcDateKey,
} from "@/lib/monitoring/domain-lookup";
import { checkAndSendDomainReminder } from "@/lib/monitoring/domain-runner";
import { handleApiError, jsonError, jsonOk } from "@/lib/api/response";

export const dynamic = "force-dynamic";

function serializeDomain(d: IDomain) {
  return {
    id: d._id.toString(),
    domainName: d.domainName,
    registrar: d.registrar || "",
    registrationDate: d.registrationDate,
    expirationDate: d.expirationDate,
    expirationSource: d.expirationSource,
    needsManualExpiration: d.needsManualExpiration,
    status: computeDomainStatus(d.expirationDate, d.needsManualExpiration),
    daysRemaining: computeDaysRemaining(d.expirationDate),
    notes: d.notes || "",
    labels: d.labels || [],
    lastCheckedAt: d.lastCheckedAt,
    lastCheckError: d.lastCheckError,
    nextReminderAt: d.nextReminderAt,
    reminderSentForExpiryDate: d.reminderSentForExpiryDate,
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
  };
}

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuthenticatedUser();
    await connectDB();

    const { searchParams } = new URL(request.url);
    const search = (searchParams.get("search") || "").trim().toLowerCase();
    const statusFilter = (searchParams.get("status") || "all").trim();
    const labelFilter = (searchParams.get("label") || "").trim();

    const filter: Record<string, unknown> = { userId: user._id };
    if (search) {
      filter.$or = [
        { domainName: { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } },
        { registrar: { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } },
        { notes: { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } },
      ];
    }
    if (labelFilter) {
      filter.labels = labelFilter;
    }

    const docs = await Domain.find(filter).sort({ expirationDate: 1, createdAt: -1 });

    let domains = docs.map(serializeDomain);
    if (statusFilter && statusFilter !== "all") {
      domains = domains.filter((d) => d.status === statusFilter);
    }

    return jsonOk({ domains });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuthenticatedUser();
    const body = await request.json();
    const parsed = domainCreateSchema.parse(body);

    const domainName = normalizeDomainName(parsed.domainName);
    if (!isValidDomainName(domainName)) {
      return jsonError("Please enter a valid public domain name (e.g. example.com).", 400);
    }

    await connectDB();

    const existing = await Domain.findOne({ userId: user._id, domainName });
    if (existing) {
      return jsonError("This domain is already in your account.", 409);
    }

    const now = new Date();
    const lookup = await lookupDomainRegistration(domainName);

    let expirationDate: Date | null = lookup.expirationDate;
    let expirationSource = lookup.source;
    let needsManualExpiration = !lookup.found;
    let lastCheckError: string | null = lookup.found ? null : lookup.message;

    // Allow manual expiration date if user supplied one (or fallback when auto lookup failed)
    if (parsed.expirationDate) {
      const manualDate = new Date(parsed.expirationDate);
      if (Number.isNaN(manualDate.getTime())) {
        return jsonError("Invalid expiration date format.", 400);
      }
      if (!lookup.found) {
        expirationDate = manualDate;
        expirationSource = "manual";
        needsManualExpiration = false;
        lastCheckError = null;
      }
    }

    const status = computeDomainStatus(expirationDate, needsManualExpiration);
    const nextReminderAt = computeNextReminderAt(expirationDate);

    const domain = await Domain.create({
      userId: user._id,
      domainName,
      registrar: lookup.registrar || "",
      registrationDate: lookup.registrationDate,
      expirationDate,
      expirationSource,
      needsManualExpiration,
      status,
      notes: parsed.notes,
      labels: parsed.labels,
      lastCheckedAt: now,
      lastCheckError,
      nextReminderAt,
    });

    await DomainExpirationRecord.create({
      userId: user._id,
      domainId: domain._id,
      domainName,
      detectedExpirationDate: expirationDate,
      registrationDate: lookup.registrationDate,
      registrar: lookup.registrar,
      source: expirationSource,
      status: expirationDate
        ? lookup.found
          ? "detected"
          : "manual_updated"
        : "manual_required",
      message: expirationDate
        ? lookup.found
          ? lookup.message
          : "Expiration date entered manually."
        : lookup.message,
      checkedAt: now,
    });

    // If newly added domain expires in exactly 3 days, send alert immediately
    if (expirationDate && toUtcDateKey(expirationDate)) {
      await checkAndSendDomainReminder(domain);
    }

    return jsonOk({ domain: serializeDomain(domain) }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
