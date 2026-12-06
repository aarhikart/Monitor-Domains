import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { connectDB } from "@/lib/db/connect";
import { PasswordReset, User } from "@/lib/db/models";
import { forgotPasswordSchema } from "@/lib/security/validation";
import { hashPassword } from "@/lib/auth/session";
import { sendPasswordResetEmail } from "@/lib/notifications/email";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { handleApiError, jsonError, jsonOk } from "@/lib/api/response";

function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`forgot:${ip}`, 5, 600);
    if (!rl.allowed) {
      return jsonError(
        `Too many password reset requests. Try again in ${rl.retryAfterSeconds}s.`,
        429
      );
    }

    const body = await request.json();
    const parsed = forgotPasswordSchema.parse(body);

    await connectDB();
    const user = await User.findOne({ email: parsed.email });

    if (user) {
      // Invalidate any previous unused reset tokens for this user
      await PasswordReset.updateMany(
        { userId: user._id, used: false },
        { $set: { used: true } }
      );

      const otp = crypto.randomInt(100000, 999999).toString();
      const rawToken = crypto.randomBytes(32).toString("hex");
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

      await PasswordReset.create({
        userId: user._id,
        email: user.email,
        otpHash: await hashPassword(otp),
        tokenHash: sha256(rawToken),
        expiresAt,
        used: false,
        attempts: 0,
      });

      const appUrl =
        process.env.NEXT_PUBLIC_APP_URL ||
        request.headers.get("origin") ||
        "http://localhost:3000";
      const resetUrl = `${appUrl}/reset-password?email=${encodeURIComponent(
        user.email
      )}&token=${encodeURIComponent(rawToken)}`;

      const emailResult = await sendPasswordResetEmail({
        to: user.email,
        name: user.name,
        otp,
        resetUrl,
      });

      if (!emailResult.sent) {
        console.warn(
          "[Sitevo Auth] Password reset email could not be delivered:",
          emailResult.error
        );
      }
    }

    return jsonOk({
      ok: true,
      message:
        "If an account with that email exists, we sent a 6-digit verification code and reset link.",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
