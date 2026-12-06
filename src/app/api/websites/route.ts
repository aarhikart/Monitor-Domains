import { NextRequest } from "next/server";
import { connectDB } from "@/lib/db/connect";
import { Website } from "@/lib/db/models";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { websiteCreateSchema } from "@/lib/security/validation";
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

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuthenticatedUser();
    await connectDB();

    const { searchParams } = new URL(request.url);
    const search = (searchParams.get("search") || "").trim();
    const statusFilter = (searchParams.get("status") || "all").trim();

    const filter: Record<string, unknown> = { userId: user._id };
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { name: { $regex: escaped, $options: "i" } },
        { url: { $regex: escaped, $options: "i" } },
      ];
    }

    const docs = await Website.find(filter).sort({ createdAt: -1 });
    let websites = docs.map(serializeWebsite);

    if (statusFilter && statusFilter !== "all") {
      websites = websites.filter((w) => w.status === statusFilter);
    }

    return jsonOk({ websites });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuthenticatedUser();
    const body = await request.json();
    const parsed = websiteCreateSchema.parse(body);

    const rawUrl = parsed.url.match(/^https?:\/\//i)
      ? parsed.url
      : `https://${parsed.url}`;
    const safeUrl = await assertSafePublicUrl(rawUrl);
    const normalizedUrl = safeUrl.toString().replace(/\/$/, "");

    await connectDB();

    const existing = await Website.findOne({
      userId: user._id,
      url: normalizedUrl,
    });
    if (existing) {
      return jsonError("This website URL is already being monitored.", 409);
    }

    const schedule = parsed.schedule ?? DEFAULT_SCHEDULE;

    const website = await Website.create({
      userId: user._id,
      name: parsed.name,
      url: normalizedUrl,
      monitoringEnabled: parsed.monitoringEnabled,
      intervalMinutes: parsed.intervalMinutes,
      slowThresholdMs: parsed.slowThresholdMs,
      schedule,
      status: parsed.monitoringEnabled ? "pending" : "paused",
      nextCheckAt: computeNextScheduledCheckAt(
        parsed.intervalMinutes,
        schedule,
        new Date()
      ),
    });

    if (parsed.monitoringEnabled) {
      await checkWebsiteNow(website);
    }

    return jsonOk({ website: serializeWebsite(website) }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
