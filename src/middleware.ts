import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

const PROTECTED_PAGES = [
  "/dashboard",
  "/domains",
  "/websites",
  "/notifications",
  "/profile",
];

const AUTH_PAGES = ["/login", "/register", "/forgot-password", "/reset-password"];

async function hasValidSession(request: NextRequest): Promise<boolean> {
  const token = request.cookies.get("sitevo_session")?.value;
  if (!token) return false;

  const secret =
    process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 16
      ? process.env.JWT_SECRET
      : "sitevo-dev-fallback-secret-change-in-env";

  try {
    await jwtVerify(token, new TextEncoder().encode(secret));
    return true;
  } catch {
    return false;
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isProtectedPage = PROTECTED_PAGES.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`)
  );
  const isAuthPage = AUTH_PAGES.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`)
  );

  if (!isProtectedPage && !isAuthPage) {
    return NextResponse.next();
  }

  const authenticated = await hasValidSession(request);

  if (isProtectedPage && !authenticated) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (isAuthPage && authenticated) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/domains/:path*",
    "/websites/:path*",
    "/notifications/:path*",
    "/profile/:path*",
    "/login",
    "/register",
    "/forgot-password",
    "/reset-password",
  ],
};
