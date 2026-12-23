import { db, type DbClient } from "@/lib/db/client";
import { assertAdmin, type Actor } from "@/lib/auth/access";
import type { AuditAction, Prisma } from "@/generated/prisma/client";

interface AuditEntry {
  userId: string | null;
  action: AuditAction;
  entityType: string;
  entityId: string;
  metadata?: Prisma.InputJsonValue;
}

/** Append-only. There is intentionally no update or delete API for audit logs. */
export async function writeAudit(entry: AuditEntry, client: DbClient = db): Promise<void> {
  await client.auditLog.create({
    data: {
      userId: entry.userId,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      metadata: entry.metadata ?? undefined,
    },
  });
}

/** Platform admin only; checked here as well as on the page, so no future caller can leak the log (F-21). */
export async function listAuditLogs(actor: Actor, params: { page: number; pageSize?: number; action?: AuditAction }) {
  assertAdmin(actor);
  const pageSize = params.pageSize ?? 25;
  const where = params.action ? { action: params.action } : {};
  const [total, items] = await Promise.all([
    db.auditLog.count({ where }),
    db.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (Math.max(1, params.page) - 1) * pageSize,
      take: pageSize,
      include: { user: { select: { name: true, email: true } } },
    }),
  ]);
  return { total, items, pageSize };
}
