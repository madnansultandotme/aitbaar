import { createHmac, timingSafeEqual } from "node:crypto";
import { secretPepper } from "./tokens";

/**
 * Short-lived codes for the live check-in QR (F-05). The check-in screen shows a QR whose link carries
 * `?c=<code>`; the code changes every minute and is accepted for a few minutes, long enough to scan and
 * type an email, short enough that a photo or forwarded link stops working.
 */
const SLOT_MS = 60_000;
/** Current minute plus the previous ones: a scanned code works for 3 to 4 minutes. */
const SLOTS_ACCEPTED = 4;

export const LIVE_CODE_PATTERN = /^[A-Za-z0-9]{10}$/;

const slotOf = (now: number) => Math.floor(now / SLOT_MS);

function codeFor(token: string, slot: number): string {
  return createHmac("sha256", secretPepper()).update(`checkin:${token}:${slot}`).digest("base64url").replace(/[-_]/g, "x").slice(0, 10);
}

/** The code the check-in screen shows right now, and the minute it belongs to (to refresh the QR). */
export function currentLiveCode(token: string, now: number = Date.now()): { code: string; slot: number } {
  const slot = slotOf(now);
  return { code: codeFor(token, slot), slot };
}

export function isLiveCodeValid(token: string, code: string | null | undefined, now: number = Date.now()): boolean {
  if (!code || !LIVE_CODE_PATTERN.test(code)) return false;
  const current = slotOf(now);
  const given = Buffer.from(code);
  for (let i = 0; i < SLOTS_ACCEPTED; i++) {
    const expected = Buffer.from(codeFor(token, current - i));
    if (expected.length === given.length && timingSafeEqual(expected, given)) return true;
  }
  return false;
}
