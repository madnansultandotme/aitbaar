import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

/**
 * Content Security Policy with a fresh nonce per request (F-16). Next.js reads the nonce from this header
 * and adds it to its own scripts, so no inline script runs unless the server rendered it. Styles keep
 * 'unsafe-inline' because React style attributes (template editor, layout) need it; scripts do not.
 */
function contentSecurityPolicy(nonce: string): string {
  const dev = process.env.NODE_ENV === "development";
  return [
    "default-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "style-src 'self' 'unsafe-inline'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "connect-src 'self'",
    ...(dev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

/**
 * 1. Sets the CSP on every page.
 * 2. Optimistic gate only: redirects visitors without a session cookie away from the organizer and platform
 *    admin areas. Real authorization (and the role split) happens on the server in every page, action and
 *    route handler.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const protectedArea =
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/organizer" ||
    pathname.startsWith("/organizer/") ||
    pathname === "/me" ||
    pathname.startsWith("/me/") ||
    pathname === "/settings" ||
    pathname === "/account/restore";
  if (protectedArea && !getSessionCookie(request)) {
    const url = new URL("/auth/login", request.url);
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = contentSecurityPolicy(nonce);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    {
      // Pages only: not API routes, static files or image optimisation, and not link prefetches.
      source: "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|ico|webp|txt|xml)$).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
