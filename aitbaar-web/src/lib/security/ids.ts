import { randomBytes } from "node:crypto";

/** Opaque, url-safe, collision-resistant id (24 hex chars with a time prefix for rough ordering). */
export function createId(): string {
  return `c${Date.now().toString(36)}${randomBytes(8).toString("hex")}`;
}
