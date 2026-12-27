import type { Prisma } from "@/generated/prisma/client";

/** How long a deleted account can be restored before the daily cleanup anonymizes it. */
export const ACCOUNT_RESTORE_DAYS = 90;
export const ACCOUNT_RESTORE_MS = ACCOUNT_RESTORE_DAYS * 24 * 60 * 60 * 1000;

/**
 * An account whose public pages, registration, check-in and new certificates are on.
 * Suspended (by the admin) and deleted (by the member) accounts are both inactive.
 */
export const activeOwnerWhere = { suspendedAt: null, deletedAt: null } satisfies Prisma.UserWhereInput;

/** Select these on an event's owner, then pass the result to `isOwnerInactive`. */
export const OWNER_STATE_SELECT = { suspendedAt: true, deletedAt: true } as const satisfies Prisma.UserSelect;

export function isOwnerInactive(owner: { suspendedAt: Date | null; deletedAt: Date | null }): boolean {
  return Boolean(owner.suspendedAt || owner.deletedAt);
}

/** The last moment a deleted account can still be restored. */
export function restoreDeadline(deletedAt: Date): Date {
  return new Date(deletedAt.getTime() + ACCOUNT_RESTORE_MS);
}
