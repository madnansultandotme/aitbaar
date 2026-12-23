import { timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db/client";
import { purgeStaleRateLimits } from "@/lib/security/rate-limit";
import { purgeExpiredRegistrationIntents } from "@/server/services/registration.service";

/**
 * Daily housekeeping (F-13), called by Vercel Cron (see vercel.json) with `Authorization: Bearer $CRON_SECRET`.
 * Removes stale limiter rows, expired or used OTP codes and portal sessions, and unused registration links.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return Response.json({ error: "CRON_SECRET is not configured." }, { status: 503 });
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }

  const now = new Date();
  const [throttle, access, intents] = await Promise.all([
    purgeStaleRateLimits(),
    db.participantAccess
      .deleteMany({
        where: {
          OR: [
            // Codes never used and past their expiry.
            { verifiedAt: null, expiresAt: { lt: now } },
            // Portal sessions that have ended.
            { verifiedAt: { not: null }, sessionExpiresAt: { lt: now } },
          ],
        },
      })
      .then((r) => r.count),
    purgeExpiredRegistrationIntents(now),
  ]);
  return Response.json({ ok: true, removed: { throttle, participantAccess: access, registrationIntents: intents } });
}
