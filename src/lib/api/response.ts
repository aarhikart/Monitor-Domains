import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class HttpError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function jsonOk<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

export function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export function handleApiError(err: unknown) {
  if (err instanceof HttpError) {
    return jsonError(err.message, err.statusCode);
  }
  if (err instanceof Error && err.message === "UNAUTHORIZED") {
    return jsonError("Authentication required.", 401);
  }
  if (err instanceof ZodError) {
    const firstIssue = err.issues[0]?.message || "Invalid input.";
    return jsonError(firstIssue, 400);
  }
  if (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: number }).code === 11000
  ) {
    return jsonError("A record with this value already exists.", 409);
  }
  console.error("[Sitevo API Error]", err);
  const message =
    err instanceof Error && err.message ? err.message : "Internal server error.";
  return jsonError(message, 500);
}
