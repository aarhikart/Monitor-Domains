import { NextRequest } from "next/server";
import { connectDB } from "@/lib/db/connect";
import { NotificationPreference } from "@/lib/db/models";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { notificationPrefsSchema } from "@/lib/security/validation";
import { handleApiError, jsonOk } from "@/lib/api/response";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireAuthenticatedUser();
    await connectDB();

    const prefs = await NotificationPreference.findOneAndUpdate(
      { userId: user._id },
      { $setOnInsert: { userId: user._id } },
      { upsert: true, new: true }
    );

    return jsonOk({
      registeredEmail: user.email,
      preferences: {
        emailEnabled: prefs.emailEnabled,
        alertEmail: prefs.alertEmail || "",
        pushEnabled: prefs.pushEnabled,
        inAppEnabled: prefs.inAppEnabled,
        domainExpirationAlerts: prefs.domainExpirationAlerts,
        websiteDownAlerts: prefs.websiteDownAlerts,
        websiteRecoveryAlerts: prefs.websiteRecoveryAlerts,
        pushDeviceCount: prefs.pushSubscriptions?.length || 0,
      },
      smtpConfigured: Boolean(
        process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS
      ),
      vapidPublicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "",
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await requireAuthenticatedUser();
    const body = await request.json();
    const parsed = notificationPrefsSchema.parse(body);

    await connectDB();

    const updateFields: Record<string, unknown> = { ...parsed };
    if (parsed.alertEmail !== undefined) {
      updateFields.alertEmail =
        parsed.alertEmail === user.email ? "" : parsed.alertEmail;
    }

    const prefs = await NotificationPreference.findOneAndUpdate(
      { userId: user._id },
      { $set: updateFields },
      { upsert: true, new: true }
    );

    return jsonOk({
      registeredEmail: user.email,
      preferences: {
        emailEnabled: prefs.emailEnabled,
        alertEmail: prefs.alertEmail || "",
        pushEnabled: prefs.pushEnabled,
        inAppEnabled: prefs.inAppEnabled,
        domainExpirationAlerts: prefs.domainExpirationAlerts,
        websiteDownAlerts: prefs.websiteDownAlerts,
        websiteRecoveryAlerts: prefs.websiteRecoveryAlerts,
        pushDeviceCount: prefs.pushSubscriptions?.length || 0,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
