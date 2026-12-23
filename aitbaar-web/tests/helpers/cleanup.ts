import { db } from "@/lib/db/client";
import type { Prisma } from "@/generated/prisma/client";

/**
 * The AuditLog table rejects UPDATE/DELETE (append-only trigger). Test cleanup removes only its own rows,
 * inside a transaction that sets the maintenance flag the trigger allows.
 */
export async function deleteAuditLogs(
  args: { where: Prisma.AuditLogWhereInput },
  /** Also removes rows logged without a user (self check-in, OTP sign-in, ...) for these events and participants. */
  run: { eventIds?: string[]; participantIds?: string[] } = {},
) {
  const extra: Prisma.AuditLogWhereInput[] = [
    ...(run.eventIds ?? []).map((id) => ({ userId: null, metadata: { path: ["eventId"], equals: id } })),
    ...(run.participantIds?.length ? [{ userId: null, entityType: "Participant", entityId: { in: run.participantIds } }] : []),
  ];
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT set_config('aitbaar.audit_maintenance', 'on', true)`;
    const removed = await tx.auditLog.deleteMany(args);
    if (extra.length > 0) await tx.auditLog.deleteMany({ where: { OR: extra } });
    return removed;
  });
}

/**
 * Better Auth keys its rate-limit rows by "<ip>|<path>". Tests that call the auth API directly
 * have no client IP, so their rows are keyed to loopback or the all-zero IPv6 address. Real
 * users never have these addresses in production, so removing them only clears test counters.
 */
export async function clearTestAuthRateLimits(extraKeyFragments: string[] = []) {
  await db.rateLimit.deleteMany({
    where: {
      OR: [
        { key: { startsWith: "127.0.0.1|" } },
        { key: { startsWith: "::1|" } },
        { key: { startsWith: "0000:0000:0000:0000:0000:0000:0000:0000|" } },
        ...extraKeyFragments.map((f) => ({ key: { contains: f } })),
      ],
    },
  });
}
