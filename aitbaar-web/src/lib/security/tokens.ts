import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

const BASE62 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

/** Cryptographically random URL-safe token (base62, unbiased via rejection sampling). */
export function generateToken(length = 12): string {
  let out = "";
  while (out.length < length) {
    const bytes = randomBytes(length * 2);
    for (const b of bytes) {
      if (b < 248 && out.length < length) out += BASE62[b % 62];
    }
  }
  return out;
}

/** 6-digit numeric one-time code. */
export function generateOtp(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/**
 * Server secret mixed into stored hashes of codes and tokens. Production refuses to run without it,
 * so hashes can never fall back to a value that is public in the source code.
 */
export function secretPepper(): string {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (secret) return secret;
  if (process.env.NODE_ENV === "production") throw new Error("BETTER_AUTH_SECRET must be set in production.");
  return "dev-only-pepper";
}

/** Uppercase letters and digits without look-alikes (no 0/O, 1/I/L), for codes people read or type. */
const READABLE = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

/** Cryptographically random code from an unambiguous alphabet (unbiased via rejection sampling). */
export function generateReadableCode(length: number): string {
  let out = "";
  const limit = 256 - (256 % READABLE.length);
  while (out.length < length) {
    for (const b of randomBytes(length * 2)) {
      if (b < limit && out.length < length) out += READABLE[b % READABLE.length];
    }
  }
  return out;
}

export function safeEqualHex(a: string, b: string): boolean {
  const ab = Buffer.from(a, "hex");
  const bb = Buffer.from(b, "hex");
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}
