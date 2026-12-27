import { Receiver } from "@upstash/qstash";
import { db } from "@/lib/db/client";
import { purgeStaleRateLimits } from "@/lib/security/rate-limit";
import { purgeExpiredRegistrationIntents } from "@/server/services/registration.service";
import { anonymizeExpiredAccounts } from "@/server/services/account-cleanup.service";

/**
 * Daily housekeeping (F-13), called by an Upstash QStash schedule (POST). Only requests signed by QStash
 * are accepted: the signature is checked against QSTASH_CURRENT_SIGNING_KEY / QSTASH_NEXT_SIGNING_KEY.
 * Removes stale limiter rows, expired or used OTP codes and portal sessions, unused registration links,
 * and anonymizes deleted accounts past their 90-day restore window.
 */
export async function POST(req: Request) {
  const currentSigningKey = process.env.QSTASH_CURRENT_SIGNING_KEY;
  const nextSigningKey = process.env.QSTASH_NEXT_SIGNING_KEY;
  if (!currentSigningKey || !nextSigningKey) {
    return Response.json({ error: "QStash signing keys are not configured." }, { status: 503 });
  }
  const signature = req.headers.get("upstash-signature");
  const body = await req.text();
  try {
    if (!signature) throw new Error("missing signature");
    await new Receiver({ currentSigningKey, nextSigningKey }).verify({ signature, body, clockTolerance: 5 });
  } catch {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }

  const now = new Date();
  const [throttle, access, intents, anonymized] = await Promise.all([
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
    anonymizeExpiredAccounts(now),
  ]);
  return Response.json({ ok: true, removed: { throttle, participantAccess: access, registrationIntents: intents, anonymizedAccounts: anonymized } });
}
