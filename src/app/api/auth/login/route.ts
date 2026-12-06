import { NextRequest } from "next/server";
import { connectDB } from "@/lib/db/connect";
import { User } from "@/lib/db/models";
import { loginSchema, normalizePhone } from "@/lib/security/validation";
import {
  setSessionCookie,
  signSessionToken,
  verifyPassword,
} from "@/lib/auth/session";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { handleApiError, jsonError, jsonOk } from "@/lib/api/response";

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`login:${ip}`, 15, 300);
    if (!rl.allowed) {
      return jsonError(
        `Too many login attempts. Try again in ${rl.retryAfterSeconds}s.`,
        429
      );
    }

    const body = await request.json();
    const parsed = loginSchema.parse(body);

    await connectDB();

    const identifier = parsed.identifier.trim();
    const isEmail = identifier.includes("@");
    const query = isEmail
      ? { email: identifier.toLowerCase() }
      : { phone: normalizePhone(identifier) };

    const user = await User.findOne(query);
    if (!user) {
      return jsonError("Invalid credentials. Please check and try again.", 401);
    }

    const valid = await verifyPassword(parsed.password, user.passwordHash);
    if (!valid) {
      return jsonError("Invalid credentials. Please check and try again.", 401);
    }

    const token = await signSessionToken(
      { sub: user._id.toString(), email: user.email, name: user.name },
      parsed.rememberMe
    );
    await setSessionCookie(token, parsed.rememberMe);

    return jsonOk({
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        phone: user.phone,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
