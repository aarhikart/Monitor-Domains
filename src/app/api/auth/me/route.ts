import { getCurrentUser } from "@/lib/auth/session";
import { handleApiError, jsonError, jsonOk } from "@/lib/api/response";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return jsonError("Authentication required.", 401);
    }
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
