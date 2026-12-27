import type { Role } from "@/generated/prisma/client";

/** Where each role lands after signing in. Members: Attending (/me). Platform admin: /admin. */
export function dashboardPathFor(role: Role): "/admin" | "/me" {
  return role === "ADMIN" ? "/admin" : "/me";
}

/** Where a deleted account (inside its 90-day window) is sent: it can only restore itself or sign out. */
export const ACCOUNT_RESTORE_PATH = "/account/restore";
