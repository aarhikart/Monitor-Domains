import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { connectDB } from "@/lib/db/connect";
import { PasswordReset, User } from "@/lib/db/models";
import { resetPasswordSchema } from "@/lib/security/validation";
import { hashPassword, verifyPassword } from "@/lib/auth/session";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { handleApiError, jsonError, jsonOk } from "@/lib/api/response";

function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`reset:${ip}`, 10, 600);
    if (!rl.allowed) {
      return jsonError(
        `Too many reset attempts. Try again in ${rl.retryAfterSeconds}s.`,
        429
      );
    }

    const body = await request.json();
    const parsed = resetPasswordSchema.parse(body);

    if (!parsed.otp && !parsed.token) {
      return jsonError("Please enter the verification code or use your reset link.", 400);
    }

    await connectDB();

    const resetRecord = await PasswordReset.findOne({
      email: parsed.email,
      used: false,
      expiresAt: { $gt: new Date() },
    }).sort({ createdAt: -1 });

    if (!resetRecord) {
      return jsonError("Invalid or expired reset code. Please request a new one.", 400);
    }

    if (resetRecord.attempts >= 5) {
      resetRecord.used = true;
      await resetRecord.save();
      return jsonError("Maximum verification attempts exceeded. Request a new code.", 400);
    }

    let verified = false;
    if (parsed.token) {
      verified = sha256(parsed.token) === resetRecord.tokenHash;
    } else if (parsed.otp) {
      verified = await verifyPassword(parsed.otp, resetRecord.otpHash);
    }

    if (!verified) {
      resetRecord.attempts += 1;
      await resetRecord.save();
      return jsonError("Invalid verification code or token.", 400);
    }

    const newHash = await hashPassword(parsed.newPassword);
    await User.updateOne(
      { _id: resetRecord.userId },
      { $set: { passwordHash: newHash } }
    );

    resetRecord.used = true;
    await resetRecord.save();

    return jsonOk({
      ok: true,
      message: "Your password has been updated. You can now sign in.",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
