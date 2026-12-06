import webpush from "web-push";
import { NotificationPreference } from "@/lib/db/models";
import { Types } from "mongoose";

export interface PushSendResult {
  sent: boolean;
  status: "sent" | "failed" | "skipped";
  error?: string;
}

function getVapidConfig() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || "mailto:alerts@sitevo.app";
  if (!publicKey || !privateKey) return null;
  return { publicKey, privateKey, subject };
}

export async function sendWebPushToUser(
  userId: Types.ObjectId | string,
  payload: { title: string; body: string; url?: string; tag?: string }
): Promise<PushSendResult> {
  const vapid = getVapidConfig();
  if (!vapid) {
    return {
      sent: false,
      status: "skipped",
      error: "VAPID keys not configured.",
    };
  }

  const prefs = await NotificationPreference.findOne({ userId });
  if (!prefs || !prefs.pushSubscriptions || prefs.pushSubscriptions.length === 0) {
    return {
      sent: false,
      status: "skipped",
      error: "No registered push subscriptions for user.",
    };
  }

  webpush.setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);

  let successCount = 0;
  let lastError: string | undefined;
  const staleEndpoints: string[] = [];

  for (const sub of prefs.pushSubscriptions) {
    try {
      await webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: {
            p256dh: sub.keys.p256dh,
            auth: sub.keys.auth,
          },
        },
        JSON.stringify({
          title: payload.title,
          body: payload.body,
          url: payload.url || "/notifications",
          tag: payload.tag || "sitevo-alert",
        })
      );
      successCount += 1;
    } catch (err: unknown) {
      const statusCode =
        typeof err === "object" && err !== null && "statusCode" in err
          ? (err as { statusCode?: number }).statusCode
          : undefined;
      if (statusCode === 404 || statusCode === 410) {
        staleEndpoints.push(sub.endpoint);
      }
      lastError = err instanceof Error ? err.message : "Push delivery failed";
    }
  }

  if (staleEndpoints.length > 0) {
    await NotificationPreference.updateOne(
      { userId },
      { $pull: { pushSubscriptions: { endpoint: { $in: staleEndpoints } } } }
    );
  }

  if (successCount > 0) {
    return { sent: true, status: "sent" };
  }

  return {
    sent: false,
    status: "failed",
    error: lastError || "Push delivery failed for all devices.",
  };
}
