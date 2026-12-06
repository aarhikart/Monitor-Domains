import { NextRequest } from "next/server";
import { connectDB } from "@/lib/db/connect";
import { User } from "@/lib/db/models";
import {
  hashPassword,
  requireAuthenticatedUser,
  verifyPassword,
} from "@/lib/auth/session";
import { changePasswordSchema } from "@/lib/security/validation";
import { handleApiError, jsonError, jsonOk } from "@/lib/api/response";

export async function POST(request: NextRequest) {
  try {
    const authUser = await requireAuthenticatedUser();
    const body = await request.json();
    const parsed = changePasswordSchema.parse(body);

    await connectDB();
    const user = await User.findById(authUser._id);
    if (!user) {
      return jsonError("User not found.", 404);
    }

    const matches = await verifyPassword(parsed.currentPassword, user.passwordHash);
    if (!matches) {
      return jsonError("Current password is incorrect.", 400);
    }

    user.passwordHash = await hashPassword(parsed.newPassword);
    await user.save();

    return jsonOk({ ok: true, message: "Password updated successfully." });
  } catch (err) {
    return handleApiError(err);
  }
}
