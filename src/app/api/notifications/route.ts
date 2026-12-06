import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db/connect";
import { Notification } from "@/lib/db/models";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { handleApiError, jsonOk } from "@/lib/api/response";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuthenticatedUser();
    await connectDB();

    const { searchParams } = new URL(request.url);
    const typeFilter = (searchParams.get("type") || "all").trim();
    const unreadOnly = searchParams.get("unreadOnly") === "true";

    const query: Record<string, unknown> = { userId: user._id };
    if (typeFilter && typeFilter !== "all") {
      query.type = typeFilter;
    }
    if (unreadOnly) {
      query.read = false;
    }

    const [notifications, unreadCount] = await Promise.all([
      Notification.find(query).sort({ createdAt: -1 }).limit(100),
      Notification.countDocuments({ userId: user._id, read: false }),
    ]);

    return jsonOk({
      unreadCount,
      notifications: notifications.map((n) => ({
        id: n._id.toString(),
        type: n.type,
        title: n.title,
        message: n.message,
        read: n.read,
        relatedDomainId: n.relatedDomainId ? n.relatedDomainId.toString() : null,
        relatedWebsiteId: n.relatedWebsiteId ? n.relatedWebsiteId.toString() : null,
        channels: n.channels,
        metadata: n.metadata,
        createdAt: n.createdAt,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await requireAuthenticatedUser();
    const body = (await request.json()) as {
      all?: boolean;
      notificationIds?: string[];
    };

    await connectDB();

    if (body.all) {
      await Notification.updateMany(
        { userId: user._id, read: false },
        { $set: { read: true } }
      );
    } else if (Array.isArray(body.notificationIds) && body.notificationIds.length > 0) {
      const validIds = body.notificationIds.filter((id) =>
        mongoose.Types.ObjectId.isValid(id)
      );
      if (validIds.length > 0) {
        await Notification.updateMany(
          { userId: user._id, _id: { $in: validIds } },
          { $set: { read: true } }
        );
      }
    }

    const unreadCount = await Notification.countDocuments({
      userId: user._id,
      read: false,
    });

    return jsonOk({ ok: true, unreadCount });
  } catch (err) {
    return handleApiError(err);
  }
}
