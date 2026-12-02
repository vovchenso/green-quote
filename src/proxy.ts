import { NextResponse, type NextRequest } from "next/server";

/**
 * UX only: sends visitors without a session cookie to the sign-in page.
 * Real authorization happens in pages and route handlers via lib/auth/session.
 */
const SESSION_COOKIES = ["authjs.session-token", "__Secure-authjs.session-token"];

export function proxy(request: NextRequest) {
  const hasSession = SESSION_COOKIES.some((name) => request.cookies.has(name));
  if (hasSession) return NextResponse.next();

  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("callbackUrl", request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/quotes/:path*", "/admin/:path*"],
};
