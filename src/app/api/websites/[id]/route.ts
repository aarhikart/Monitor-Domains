import mongoose from "mongoose";
import { NextRequest } from "next/server";
import { connectDB } from "@/lib/db/connect";
import {
  Website,
  WebsiteMonitoringHistory,
  WebsiteOutage,
} from "@/lib/db/models";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { websiteUpdateSchema } from "@/lib/security/validation";
import { assertSafePublicUrl } from "@/lib/security/ssrf";
import { checkWebsiteNow } from "@/lib/monitoring/uptime-runner";
import {
  computeNextScheduledCheckAt,
  DEFAULT_SCHEDULE,
} from "@/lib/monitoring/schedule";
import { handleApiError, jsonError, jsonOk } from "@/lib/api/response";

export const dynamic = "force-dynamic";

function serializeWebsite(w: InstanceType<typeof Website>) {
  return {
    id: w._id.toString(),
    name: w.name,
    url: w.url,
    monitoringEnabled: w.monitoringEnabled,
    intervalMinutes: w.intervalMinutes,
    slowThresholdMs: w.slowThresholdMs,
    schedule: w.schedule || DEFAULT_SCHEDULE,
    status: w.monitoringEnabled ? w.status : "paused",
    consecutiveFailures: w.consecutiveFailures,
    lastCheckedAt: w.lastCheckedAt,
    nextCheckAt: w.nextCheckAt,
    lastSuccessfulCheckAt: w.lastSuccessfulCheckAt,
    lastFailedCheckAt: w.lastFailedCheckAt,
    lastResponseTimeMs: w.lastResponseTimeMs,
    lastHttpStatus: w.lastHttpStatus,
    lastError: w.lastError,
    currentOutageId: w.currentOutageId ? w.currentOutageId.toString() : null,
    createdAt: w.createdAt,
    updatedAt: w.updatedAt,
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
      return jsonError("Invalid website ID.", 400);
    }

    await connectDB();
    const website = await Website.findOne({ _id: id, userId: user._id });
    if (!website) {
      return jsonError("Website not found.", 404);
    }

    const [history, outages] = await Promise.all([
      WebsiteMonitoringHistory.find({ websiteId: website._id, userId: user._id })
        .sort({ checkedAt: -1 })
        .limit(60),
      WebsiteOutage.find({ websiteId: website._id, userId: user._id })
        .sort({ startedAt: -1 })
        .limit(20),
    ]);

    const totalChecks = history.length;
    const healthyChecks = history.filter(
      (h) => h.status === "online" || h.status === "slow"
    ).length;
    const uptimePercent =
      totalChecks > 0 ? Math.round((healthyChecks / totalChecks) * 1000) / 10 : null;
    const latencies = history
      .map((h) => h.responseTimeMs)
      .filter((ms): ms is number => typeof ms === "number" && ms > 0);
    const avgResponseMs =
      latencies.length > 0
        ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length)
        : null;

    return jsonOk({
      website: serializeWebsite(website),
      stats: {
        uptimePercent,
        avgResponseMs,
        totalChecks,
      },
      history: history.map((h) => ({
        id: h._id.toString(),
        checkedAt: h.checkedAt,
        status: h.status,
        responseTimeMs: h.responseTimeMs,
        httpStatus: h.httpStatus,
        errorMessage: h.errorMessage,
        confirmed: h.confirmed,
      })),
      outages: outages.map((o) => ({
        id: o._id.toString(),
        startedAt: o.startedAt,
        endedAt: o.endedAt,
        durationSeconds: o.durationSeconds,
        isOngoing: o.isOngoing,
        reason: o.reason,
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
      return jsonError("Invalid website ID.", 400);
    }

    const body = await request.json();
    const parsed = websiteUpdateSchema.parse(body);

    await connectDB();
    const website = await Website.findOne({ _id: id, userId: user._id });
    if (!website) {
      return jsonError("Website not found.", 404);
    }

    if (parsed.name !== undefined) website.name = parsed.name;
    if (parsed.intervalMinutes !== undefined) {
      website.intervalMinutes = parsed.intervalMinutes;
    }
    if (parsed.slowThresholdMs !== undefined) {
      website.slowThresholdMs = parsed.slowThresholdMs;
    }
    if (parsed.schedule !== undefined) {
      website.schedule = parsed.schedule;
      website.nextCheckAt = computeNextScheduledCheckAt(
        website.intervalMinutes,
        website.schedule,
        new Date()
      );
    }

    if (parsed.url !== undefined) {
      const rawUrl = parsed.url.match(/^https?:\/\//i)
        ? parsed.url
        : `https://${parsed.url}`;
      const safeUrl = await assertSafePublicUrl(rawUrl);
      website.url = safeUrl.toString().replace(/\/$/, "");
    }

    let shouldCheckNow = false;
    if (parsed.monitoringEnabled !== undefined) {
      const wasEnabled = website.monitoringEnabled;
      website.monitoringEnabled = parsed.monitoringEnabled;
      if (!parsed.monitoringEnabled) {
        website.status = "paused";
      } else if (!wasEnabled) {
        website.status = "pending";
        website.nextCheckAt = new Date();
        shouldCheckNow = true;
      }
    }

    await website.save();
    if (shouldCheckNow) {
      await checkWebsiteNow(website);
    }

    return jsonOk({ website: serializeWebsite(website) });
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
      return jsonError("Invalid website ID.", 400);
    }

    await connectDB();
    const deleted = await Website.findOneAndDelete({ _id: id, userId: user._id });
    if (!deleted) {
      return jsonError("Website not found.", 404);
    }

    await Promise.all([
      WebsiteMonitoringHistory.deleteMany({
        websiteId: deleted._id,
        userId: user._id,
      }),
      WebsiteOutage.deleteMany({
        websiteId: deleted._id,
        userId: user._id,
      }),
    ]);

    return jsonOk({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
