import { AppError } from "@/lib/errors";

function hostOf(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    return new URL(value).host;
  } catch {
    return null;
  }
}

/**
 * Second layer of CSRF defence for cookie-authenticated route handlers that change state
 * (the first layer is `SameSite=Lax` on every session cookie).
 *
 * Rejects browser requests that come from another site. Requests without an Origin header
 * (server-to-server clients, which carry no ambient cookies) are allowed, unless the browser
 * says the request is cross-site via Fetch Metadata.
 */
export function assertSameOrigin(req: Request): void {
  const forbidden = new AppError("FORBIDDEN", "This request was blocked because it came from another site.");

  if (req.headers.get("sec-fetch-site") === "cross-site") throw forbidden;

  const origin = req.headers.get("origin");
  if (!origin) return;
  const originHost = hostOf(origin);
  if (!originHost) throw forbidden;

  const allowed = new Set(
    [
      new URL(req.url).host,
      req.headers.get("x-forwarded-host")?.split(",")[0]?.trim(),
      req.headers.get("host"),
      hostOf(process.env.NEXT_PUBLIC_APP_URL),
      hostOf(process.env.BETTER_AUTH_URL),
    ].filter((h): h is string => Boolean(h)),
  );
  if (!allowed.has(originHost)) throw forbidden;
}
