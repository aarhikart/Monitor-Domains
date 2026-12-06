import { Types } from "mongoose";
import {
  Notification,
  NotificationPreference,
  User,
} from "@/lib/db/models";
import type { NotificationType } from "@/lib/db/models/Notification";
import { sendEmail } from "./email";
import { sendWebPushToUser } from "./push";

export interface DispatchNotificationInput {
  userId: Types.ObjectId | string;
  type: NotificationType;
  title: string;
  message: string;
  dedupeKey?: string;
  relatedDomainId?: Types.ObjectId | string | null;
  relatedWebsiteId?: Types.ObjectId | string | null;
  emailSubject?: string;
  emailBadge?: string;
  emailBadgeColor?: string;
  emailBodyHtml?: string;
  pushUrl?: string;
  metadata?: Record<string, unknown>;
}

export async function dispatchNotification(input: DispatchNotificationInput) {
  // Check dedupe upfront to avoid double work
  if (input.dedupeKey) {
    const existing = await Notification.findOne({
      userId: input.userId,
      dedupeKey: input.dedupeKey,
    });
    if (existing) {
      return { created: false, notification: existing };
    }
  }

  const [user, prefsDoc] = await Promise.all([
    User.findById(input.userId).select("email name"),
    NotificationPreference.findOneAndUpdate(
      { userId: input.userId },
      { $setOnInsert: { userId: input.userId } },
      { upsert: true, new: true }
    ),
  ]);

  if (!user) {
    return { created: false, notification: null };
  }

  // Check per-category preference toggles
  const categoryAllowed =
    (input.type === "domain_expiration" && prefsDoc.domainExpirationAlerts) ||
    (input.type === "website_down" && prefsDoc.websiteDownAlerts) ||
    (input.type === "website_recovery" && prefsDoc.websiteRecoveryAlerts) ||
    input.type === "system";

  let notification;
  try {
    notification = await Notification.create({
      userId: input.userId,
      type: input.type,
      title: input.title,
      message: input.message,
      relatedDomainId: input.relatedDomainId ?? null,
      relatedWebsiteId: input.relatedWebsiteId ?? null,
      dedupeKey: input.dedupeKey,
      read: false,
      channels: {
        inApp: Boolean(prefsDoc.inAppEnabled && categoryAllowed),
        email: {
          sent: false,
          status:
            prefsDoc.emailEnabled && categoryAllowed ? "skipped" : "disabled",
        },
        push: {
          sent: false,
          status:
            prefsDoc.pushEnabled && categoryAllowed ? "skipped" : "disabled",
        },
      },
      metadata: input.metadata ?? {},
    });
  } catch (err: unknown) {
    // Handle race-condition duplicate key cleanly
    if (
      typeof err === "object" &&
      err !== null &&
      "code" in err &&
      (err as { code?: number }).code === 11000
    ) {
      const existing = await Notification.findOne({
        userId: input.userId,
        dedupeKey: input.dedupeKey,
      });
      return { created: false, notification: existing };
    }
    throw err;
  }

  if (!categoryAllowed) {
    return { created: true, notification };
  }

  // Email delivery
  const recipientEmail =
    (prefsDoc.alertEmail && prefsDoc.alertEmail.trim()) || user.email;
  if (prefsDoc.emailEnabled && recipientEmail) {
    const emailResult = await sendEmail({
      to: recipientEmail,
      subject: input.emailSubject || input.title,
      title: input.title,
      badge: input.emailBadge || "Sitevo Alert",
      badgeColor: input.emailBadgeColor || "#6332EB",
      bodyHtml:
        input.emailBodyHtml ||
        `<p style="margin:0;font-size:15px;line-height:1.6;color:#4B4660;">${input.message}</p>`,
      text: `${input.title}\n\n${input.message}`,
    });

    notification.channels.email = {
      sent: emailResult.sent,
      status: emailResult.status,
      error: emailResult.error,
      sentAt: emailResult.sent ? new Date() : undefined,
    };
  }

  // Web Push delivery
  if (prefsDoc.pushEnabled) {
    const pushResult = await sendWebPushToUser(input.userId, {
      title: input.title,
      body: input.message,
      url: input.pushUrl || "/notifications",
      tag: input.dedupeKey || input.type,
    });

    notification.channels.push = {
      sent: pushResult.sent,
      status: pushResult.status,
      error: pushResult.error,
      sentAt: pushResult.sent ? new Date() : undefined,
    };
  }

  await notification.save();
  return { created: true, notification };
}
