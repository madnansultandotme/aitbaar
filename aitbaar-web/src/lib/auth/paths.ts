import type { Role } from "@/generated/prisma/client";

/** Where each role lands after signing in. Members resolve their intent in /dashboard; admins go to /admin. */
export function dashboardPathFor(role: Role): "/admin" | "/dashboard" {
  return role === "ADMIN" ? "/admin" : "/dashboard";
}

/** Where a deleted account (inside its 90-day window) is sent: it can only restore itself or sign out. */
export const ACCOUNT_RESTORE_PATH = "/account/restore";
