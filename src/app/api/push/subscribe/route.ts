import { NextRequest } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db/connect";
import { NotificationPreference } from "@/lib/db/models";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { handleApiError, jsonOk } from "@/lib/api/response";

const pushSubscribeSchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({
    p256dh: z.string().min(10),
    auth: z.string().min(5),
  }),
});

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuthenticatedUser();
    const body = await request.json();
    const sub = pushSubscribeSchema.parse(body);

    await connectDB();

    // Remove existing subscription with same endpoint then push fresh
    await NotificationPreference.findOneAndUpdate(
      { userId: user._id },
      { $pull: { pushSubscriptions: { endpoint: sub.endpoint } } },
      { upsert: true }
    );

    const updated = await NotificationPreference.findOneAndUpdate(
      { userId: user._id },
      {
        $push: {
          pushSubscriptions: {
            endpoint: sub.endpoint,
            keys: sub.keys,
            userAgent: request.headers.get("user-agent") || "",
            createdAt: new Date(),
          },
        },
        $set: { pushEnabled: true },
      },
      { upsert: true, new: true }
    );

    return jsonOk({
      ok: true,
      pushEnabled: updated.pushEnabled,
      pushDeviceCount: updated.pushSubscriptions.length,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const user = await requireAuthenticatedUser();
    const body = (await request.json().catch(() => ({}))) as { endpoint?: string };

    await connectDB();

    if (body.endpoint) {
      await NotificationPreference.updateOne(
        { userId: user._id },
        { $pull: { pushSubscriptions: { endpoint: body.endpoint } } }
      );
    } else {
      await NotificationPreference.updateOne(
        { userId: user._id },
        { $set: { pushSubscriptions: [], pushEnabled: false } }
      );
    }

    return jsonOk({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
