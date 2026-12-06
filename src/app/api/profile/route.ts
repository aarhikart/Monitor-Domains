import { NextRequest } from "next/server";
import { connectDB } from "@/lib/db/connect";
import { User } from "@/lib/db/models";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { updateProfileSchema } from "@/lib/security/validation";
import { handleApiError, jsonError, jsonOk } from "@/lib/api/response";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireAuthenticatedUser();
    return jsonOk({
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        phone: user.phone,
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await requireAuthenticatedUser();
    const body = await request.json();
    const parsed = updateProfileSchema.parse(body);

    await connectDB();

    const phoneConflict = await User.findOne({
      phone: parsed.phone,
      _id: { $ne: user._id },
    });
    if (phoneConflict) {
      return jsonError("This phone number is already used by another account.", 409);
    }

    const updated = await User.findByIdAndUpdate(
      user._id,
      { $set: { name: parsed.name, phone: parsed.phone } },
      { new: true }
    ).select("-passwordHash");

    if (!updated) {
      return jsonError("User not found.", 404);
    }

    return jsonOk({
      user: {
        id: updated._id.toString(),
        name: updated.name,
        email: updated.email,
        phone: updated.phone,
        createdAt: updated.createdAt,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
