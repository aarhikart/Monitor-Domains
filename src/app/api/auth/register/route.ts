import { NextRequest } from "next/server";
import { connectDB } from "@/lib/db/connect";
import { NotificationPreference, User } from "@/lib/db/models";
import { registerSchema } from "@/lib/security/validation";
import {
  hashPassword,
  setSessionCookie,
  signSessionToken,
} from "@/lib/auth/session";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { handleApiError, jsonError, jsonOk } from "@/lib/api/response";

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`register:${ip}`, 10, 600);
    if (!rl.allowed) {
      return jsonError(
        `Too many registration attempts. Try again in ${rl.retryAfterSeconds}s.`,
        429
      );
    }

    const body = await request.json();
    const parsed = registerSchema.parse(body);

    await connectDB();

    const existingEmail = await User.findOne({ email: parsed.email });
    if (existingEmail) {
      return jsonError("An account with this email already exists.", 409);
    }

    const existingPhone = await User.findOne({ phone: parsed.phone });
    if (existingPhone) {
      return jsonError("An account with this phone number already exists.", 409);
    }

    const passwordHash = await hashPassword(parsed.password);
    const user = await User.create({
      name: parsed.name,
      email: parsed.email,
      phone: parsed.phone,
      passwordHash,
    });

    await NotificationPreference.create({
      userId: user._id,
      emailEnabled: true,
      pushEnabled: false,
      inAppEnabled: true,
      domainExpirationAlerts: true,
      websiteDownAlerts: true,
      websiteRecoveryAlerts: true,
    });

    const token = await signSessionToken(
      { sub: user._id.toString(), email: user.email, name: user.name },
      true
    );
    await setSessionCookie(token, true);

    return jsonOk(
      {
        user: {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          phone: user.phone,
        },
      },
      201
    );
  } catch (err) {
    return handleApiError(err);
  }
}
