import { headers } from "next/headers";
import { db } from "@/lib/db/client";
import { AppError } from "@/lib/errors";

export interface RateLimitRule {
  /** Namespace, e.g. "attendance". */
  name: string;
  limit: number;
  windowSeconds: number;
}

export const RATE_LIMITS = {
  attendance: { name: "attendance", limit: 10, windowSeconds: 60 },
  attendanceEmail: { name: "attendance-email", limit: 5, windowSeconds: 300 },
  otpRequest: { name: "otp-request", limit: 5, windowSeconds: 900 },
  /** Over this the request is dropped silently (no error), so it cannot be used to lock someone out or probe. */
  otpRequestEmail: { name: "otp-request-email", limit: 5, windowSeconds: 900 },
  otpVerify: { name: "otp-verify", limit: 10, windowSeconds: 900 },
  certificateGenerate: { name: "certificate-generate", limit: 10, windowSeconds: 600 },
  certificateAccess: { name: "certificate-access", limit: 20, windowSeconds: 60 },
  verify: { name: "verify", limit: 60, windowSeconds: 60 },
  /** Failed staff sign-ins per email, whatever the source IP. Counted only on failure. */
  loginFailures: { name: "login-failures", limit: 10, windowSeconds: 900 },
  registration: { name: "registration", limit: 10, windowSeconds: 600 },
  /** Confirmation emails per event and address. Over it the request is dropped silently. */
  registrationEmail: { name: "registration-email", limit: 3, windowSeconds: 600 },
  registrationConfirm: { name: "registration-confirm", limit: 20, windowSeconds: 600 },
  registrationCancel: { name: "registration-cancel", limit: 10, windowSeconds: 600 },
} satisfies Record<string, RateLimitRule>;

/**
 * Database-backed fixed-window limiter (works across serverless instances).
 * One atomic upsert per check.
 */
export async function consumeRateLimit(rule: RateLimitRule, identifier: string) {
  const key = `${rule.name}:${identifier}`.slice(0, 250);
  const rows = await db.$queryRaw<{ count: number; windowStart: Date }[]>`
    INSERT INTO "Throttle" ("key", "count", "windowStart")
    VALUES (${key}, 1, now())
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE
        WHEN "Throttle"."windowStart" < now() - make_interval(secs => ${rule.windowSeconds})
        THEN 1 ELSE "Throttle"."count" + 1 END,
      "windowStart" = CASE
        WHEN "Throttle"."windowStart" < now() - make_interval(secs => ${rule.windowSeconds})
        THEN now() ELSE "Throttle"."windowStart" END
    RETURNING "count", "windowStart"`;
  const count = Number(rows[0]?.count ?? 1);
  return { allowed: count <= rule.limit, count, limit: rule.limit };
}

export async function enforceRateLimit(rule: RateLimitRule, identifier: string): Promise<void> {
  const result = await consumeRateLimit(rule, identifier);
  if (!result.allowed) {
    throw new AppError("RATE_LIMITED", "Too many attempts. Please wait a few minutes and try again.");
  }
}

/** Reads a limiter's current count without consuming it. */
export async function peekRateLimit(rule: RateLimitRule, identifier: string) {
  const key = `${rule.name}:${identifier}`.slice(0, 250);
  const rows = await db.$queryRaw<{ count: number }[]>`
    SELECT "count" FROM "Throttle"
    WHERE "key" = ${key} AND "windowStart" >= now() - make_interval(secs => ${rule.windowSeconds})`;
  const count = Number(rows[0]?.count ?? 0);
  return { allowed: count < rule.limit, count, limit: rule.limit };
}

/**
 * The client IP. On Vercel, `x-vercel-forwarded-for` and `x-forwarded-for` are set by the platform and
 * cannot be spoofed by the client (https://vercel.com/docs/headers/request-headers). Behind any other
 * proxy, make sure that proxy overwrites `x-forwarded-for`, otherwise every per-IP limit can be bypassed.
 */
export function ipFromHeaders(h: Headers): string {
  const vercel = h.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return vercel || forwarded || h.get("x-real-ip") || "unknown";
}

export async function getClientIp(): Promise<string> {
  return ipFromHeaders(await headers());
}

/** Cleanup of stale limiter rows (run daily by /api/cron/cleanup). */
export async function purgeStaleRateLimits(): Promise<number> {
  return db.$executeRaw`DELETE FROM "Throttle" WHERE "windowStart" < now() - interval '1 day'`;
}
