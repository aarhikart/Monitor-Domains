import mongoose from "mongoose";
import { NextRequest } from "next/server";
import { connectDB } from "@/lib/db/connect";
import { Website } from "@/lib/db/models";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { checkWebsiteNow } from "@/lib/monitoring/uptime-runner";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { handleApiError, jsonError, jsonOk } from "@/lib/api/response";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthenticatedUser();
    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return jsonError("Invalid website ID.", 400);
    }

    const rl = checkRateLimit(`manual_check:${user._id.toString()}:${id}`, 10, 60);
    if (!rl.allowed) {
      return jsonError(
        `Please wait ${rl.retryAfterSeconds}s before triggering another manual check.`,
        429
      );
    }

    await connectDB();
    const website = await Website.findOne({ _id: id, userId: user._id });
    if (!website) {
      return jsonError("Website not found.", 404);
    }

    if (!website.monitoringEnabled) {
      return jsonError("Monitoring is paused for this website. Resume it first.", 400);
    }

    const updated = await checkWebsiteNow(website);
    return jsonOk({
      website: {
        id: updated._id.toString(),
        name: updated.name,
        url: updated.url,
        monitoringEnabled: updated.monitoringEnabled,
        intervalMinutes: updated.intervalMinutes,
        slowThresholdMs: updated.slowThresholdMs,
        status: updated.status,
        consecutiveFailures: updated.consecutiveFailures,
        lastCheckedAt: updated.lastCheckedAt,
        nextCheckAt: updated.nextCheckAt,
        lastSuccessfulCheckAt: updated.lastSuccessfulCheckAt,
        lastFailedCheckAt: updated.lastFailedCheckAt,
        lastResponseTimeMs: updated.lastResponseTimeMs,
        lastHttpStatus: updated.lastHttpStatus,
        lastError: updated.lastError,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
