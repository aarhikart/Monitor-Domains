import mongoose from "mongoose";
import { NextRequest } from "next/server";
import { connectDB } from "@/lib/db/connect";
import { Domain, DomainExpirationRecord } from "@/lib/db/models";
import type { IDomain } from "@/lib/db/models";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { domainUpdateSchema } from "@/lib/security/validation";
import {
  computeDaysRemaining,
  computeDomainStatus,
  computeNextReminderAt,
  toUtcDateKey,
} from "@/lib/monitoring/domain-lookup";
import {
  checkAndSendDomainReminder,
  refreshDomainRecord,
} from "@/lib/monitoring/domain-runner";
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

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthenticatedUser();
    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return jsonError("Invalid domain ID.", 400);
    }

    await connectDB();
    const domain = await Domain.findOne({ _id: id, userId: user._id });
    if (!domain) {
      return jsonError("Domain not found.", 404);
    }

    const records = await DomainExpirationRecord.find({
      domainId: domain._id,
      userId: user._id,
    })
      .sort({ checkedAt: -1 })
      .limit(20);

    return jsonOk({
      domain: serializeDomain(domain),
      records: records.map((r) => ({
        id: r._id.toString(),
        detectedExpirationDate: r.detectedExpirationDate,
        registrationDate: r.registrationDate,
        registrar: r.registrar,
        source: r.source,
        status: r.status,
        message: r.message,
        checkedAt: r.checkedAt,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthenticatedUser();
    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return jsonError("Invalid domain ID.", 400);
    }

    const body = await request.json();
    const parsed = domainUpdateSchema.parse(body);

    await connectDB();
    const domain = await Domain.findOne({ _id: id, userId: user._id });
    if (!domain) {
      return jsonError("Domain not found.", 404);
    }

    if (parsed.notes !== undefined) domain.notes = parsed.notes;
    if (parsed.labels !== undefined) domain.labels = parsed.labels;
    if (parsed.registrar !== undefined) domain.registrar = parsed.registrar;

    if (parsed.refreshAuto) {
      await domain.save();
      const refreshed = await refreshDomainRecord(domain);
      return jsonOk({ domain: serializeDomain(refreshed) });
    }

    if (parsed.expirationDate !== undefined) {
      if (parsed.expirationDate === null || parsed.expirationDate === "") {
        domain.expirationDate = null;
        domain.needsManualExpiration = true;
        domain.expirationSource = "manual";
        domain.nextReminderAt = null;
        domain.reminderSentForExpiryDate = null;
      } else {
        const nextExp = new Date(parsed.expirationDate);
        if (Number.isNaN(nextExp.getTime())) {
          return jsonError("Invalid expiration date.", 400);
        }
        const oldKey = domain.expirationDate
          ? toUtcDateKey(new Date(domain.expirationDate))
          : null;
        const newKey = toUtcDateKey(nextExp);

        domain.expirationDate = nextExp;
        domain.expirationSource = "manual";
        domain.needsManualExpiration = false;
        domain.lastCheckError = null;
        domain.nextReminderAt = computeNextReminderAt(nextExp);

        if (oldKey !== newKey) {
          domain.reminderSentForExpiryDate = null;
        }

        await DomainExpirationRecord.create({
          userId: user._id,
          domainId: domain._id,
          domainName: domain.domainName,
          detectedExpirationDate: nextExp,
          registrar: domain.registrar,
          source: "manual",
          status: "manual_updated",
          message: "Expiration date manually updated.",
          checkedAt: new Date(),
        });
      }
    }

    domain.status = computeDomainStatus(
      domain.expirationDate,
      domain.needsManualExpiration
    );
    await domain.save();
    await checkAndSendDomainReminder(domain);

    return jsonOk({ domain: serializeDomain(domain) });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthenticatedUser();
    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return jsonError("Invalid domain ID.", 400);
    }

    await connectDB();
    const deleted = await Domain.findOneAndDelete({ _id: id, userId: user._id });
    if (!deleted) {
      return jsonError("Domain not found.", 404);
    }

    await DomainExpirationRecord.deleteMany({
      domainId: deleted._id,
      userId: user._id,
    });

    return jsonOk({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
