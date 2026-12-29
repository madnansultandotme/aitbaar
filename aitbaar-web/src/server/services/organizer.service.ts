import { db } from "@/lib/db/client";
import { AppError } from "@/lib/errors";
import { assertAdmin, type Actor } from "@/lib/auth/access";
import { countPresentPeople, getEventStats, GOING_ONLY, withPresentCounts } from "@/server/repositories/event.repository";
import { writeAudit } from "./audit.service";
import { restoreDeadline } from "@/lib/auth/account-state";
import type { EventStatus, Prisma } from "@/generated/prisma/client";

// Everything in this file is for the platform admin only. Every function re-checks the role.

/** Platform-wide numbers for the admin overview. */
export async function getPlatformSummary(actor: Actor) {
  assertAdmin(actor);
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const [organizers, suspended, newOrganizers, events, liveEvents, registrations, attendance, certificates, revoked, templates] =
    await Promise.all([
      db.user.count({ where: { role: "HOST" } }),
      db.user.count({ where: { role: "HOST", suspendedAt: { not: null } } }),
      db.user.count({ where: { role: "HOST", createdAt: { gte: since } } }),
      db.event.count(),
      db.event.count({ where: { attendanceStatus: "OPEN" } }),
      db.registration.count({ where: { status: "GOING" } }),
      countPresentPeople(), // people who attended, once per event (not once per day)
      db.certificate.count(),
      db.certificate.count({ where: { status: "REVOKED" } }),
      db.certificateTemplate.count(),
    ]);
  const [recentOrganizers, recentEventsRaw, liveRaw] = await Promise.all([
    db.user.findMany({
      where: { role: "HOST" },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { id: true, name: true, email: true, createdAt: true, suspendedAt: true, _count: { select: { events: true } } },
    }),
    db.event.findMany({
      orderBy: { createdAt: "desc" },
      take: 6,
      include: {
        createdBy: { select: { id: true, name: true } },
        _count: { select: { registrations: GOING_ONLY, certificates: true, days: true } },
      },
    }),
    db.event.findMany({
      where: { attendanceStatus: "OPEN" },
      orderBy: { date: "desc" },
      take: 5,
      include: { createdBy: { select: { name: true } }, _count: { select: { registrations: GOING_ONLY, days: true } } },
    }),
  ]);
  const [recentEvents, live] = await Promise.all([withPresentCounts(recentEventsRaw), withPresentCounts(liveRaw)]);
  return {
    organizers,
    suspended,
    newOrganizers,
    events,
    liveEvents,
    registrations,
    attendance,
    certificates,
    revoked,
    templates,
    recentOrganizers,
    recentEvents,
    live,
  };
}

export async function listOrganizers(actor: Actor, opts: { q?: string; page?: number; pageSize?: number } = {}) {
  assertAdmin(actor);
  const pageSize = opts.pageSize ?? 25;
  const page = Math.max(1, opts.page ?? 1);
  const q = opts.q?.trim();
  const where: Prisma.UserWhereInput = {
    role: "HOST",
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { email: { contains: q.toLowerCase() } },
            { organizerProfile: { slug: { contains: q.toLowerCase() } } },
          ],
        }
      : {}),
  };
  const [total, items] = await Promise.all([
    db.user.count({ where }),
    db.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        name: true,
        email: true,
        emailVerified: true,
        createdAt: true,
        suspendedAt: true,
        deletedAt: true,
        organizerProfile: { select: { slug: true } },
        _count: { select: { events: true, templates: true } },
      },
    }),
  ]);
  // Certificates issued across each organizer's events.
  const grouped = await db.certificate.groupBy({
    by: ["eventId"],
    where: { event: { createdById: { in: items.map((i) => i.id) } } },
    _count: { _all: true },
  });
  const events = await db.event.findMany({
    where: { id: { in: grouped.map((g) => g.eventId) } },
    select: { id: true, createdById: true },
  });
  const ownerByEvent = new Map(events.map((e) => [e.id, e.createdById]));
  const certsByOwner = new Map<string, number>();
  for (const g of grouped) {
    const owner = ownerByEvent.get(g.eventId);
    if (owner) certsByOwner.set(owner, (certsByOwner.get(owner) ?? 0) + g._count._all);
  }
  return { total, page, pageSize, items: items.map((i) => ({ ...i, certificates: certsByOwner.get(i.id) ?? 0 })) };
}

export async function getOrganizerDetail(actor: Actor, userId: string) {
  assertAdmin(actor);
  const user = await db.user.findFirst({
    where: { id: userId, role: "HOST" },
    select: {
      id: true,
      name: true,
      email: true,
      emailVerified: true,
      createdAt: true,
      suspendedAt: true,
      deletedAt: true,
      organizerProfile: true,
      _count: { select: { templates: true } },
    },
  });
  if (!user) throw new AppError("NOT_FOUND", "Organizer not found.");
  const [eventsRaw, certificates, history] = await Promise.all([
    db.event.findMany({
      where: { createdById: userId },
      orderBy: { date: "desc" },
      take: 50,
      include: { _count: { select: { registrations: GOING_ONLY, certificates: true, days: true } } },
    }),
    db.certificate.count({ where: { event: { createdById: userId } } }),
    db.auditLog.findMany({
      where: { entityId: userId, action: { in: ["ORGANIZER_SUSPENDED", "ORGANIZER_REACTIVATED", "ACCOUNT_DELETION_REQUESTED", "ACCOUNT_RESTORED"] } },
      orderBy: { createdAt: "desc" },
      take: 10,
      include: { user: { select: { name: true } } },
    }),
  ]);
  return { user, events: await withPresentCounts(eventsRaw), certificates, history };
}

/**
 * Suspend an organizer. They are signed out immediately and cannot sign in; their public pages
 * and check-in links stop working. Nothing is deleted, so reactivating restores everything.
 */
export async function suspendOrganizer(actor: Actor, userId: string, reason?: string) {
  assertAdmin(actor);
  const target = await db.user.findUnique({ where: { id: userId }, select: { id: true, role: true, suspendedAt: true, deletedAt: true } });
  if (!target || target.role !== "HOST") throw new AppError("NOT_FOUND", "Organizer not found.");
  if (target.deletedAt) throw new AppError("CONFLICT", "Deleted organizer accounts cannot be suspended. Restore the account first.");
  if (target.suspendedAt) return;
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { suspendedAt: new Date() } });
    await tx.session.deleteMany({ where: { userId } });
    await writeAudit(
      {
        userId: actor.id,
        action: "ORGANIZER_SUSPENDED",
        entityType: "User",
        entityId: userId,
        metadata: { reason: reason?.trim().slice(0, 500) || null },
      },
      tx,
    );
  });
}

export async function reactivateOrganizer(actor: Actor, userId: string) {
  assertAdmin(actor);
  const target = await db.user.findUnique({ where: { id: userId }, select: { id: true, role: true, suspendedAt: true, deletedAt: true } });
  if (!target || target.role !== "HOST") throw new AppError("NOT_FOUND", "Organizer not found.");
  if (target.deletedAt) throw new AppError("CONFLICT", "Deleted organizer accounts cannot be reactivated. Restore the account first.");
  if (!target.suspendedAt) return;
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { suspendedAt: null } });
    await writeAudit({ userId: actor.id, action: "ORGANIZER_REACTIVATED", entityType: "User", entityId: userId }, tx);
  });
}

/** Soft-delete an organizer using the platform's existing 90-day restore lifecycle. */
function validatedOrganizerIds(userIds: string[]) {
  const ids = [...new Set(userIds.map((id) => id.trim()).filter(Boolean))];
  if (ids.length === 0 || ids.length > 100 || ids.some((id) => id.length > 128)) {
    throw new AppError("INVALID_INPUT", "Select between 1 and 100 organizer accounts.");
  }
  return ids;
}

export async function bulkSuspendOrganizers(actor: Actor, userIds: string[], reason?: string) {
  assertAdmin(actor);
  const ids = validatedOrganizerIds(userIds);
  const targets = await db.user.findMany({
    where: { id: { in: ids }, role: "HOST" },
    select: { id: true, suspendedAt: true, deletedAt: true },
  });
  if (targets.length !== ids.length) throw new AppError("NOT_FOUND", "One or more selected organizer accounts are unavailable.");
  if (targets.some((target) => target.deletedAt || target.suspendedAt)) {
    throw new AppError("CONFLICT", "Bulk suspension only works for active accounts. Remove suspended or deletion-scheduled accounts from the selection.");
  }

  const suspendedAt = new Date();
  await db.$transaction(async (tx) => {
    const updated = await tx.user.updateMany({
      where: { id: { in: ids }, role: "HOST", suspendedAt: null, deletedAt: null },
      data: { suspendedAt },
    });
    if (updated.count !== ids.length) throw new AppError("CONFLICT", "One or more accounts changed. Refresh the list and try again.");
    await tx.session.deleteMany({ where: { userId: { in: ids } } });
    for (const userId of ids) {
      await writeAudit({
        userId: actor.id,
        action: "ORGANIZER_SUSPENDED",
        entityType: "User",
        entityId: userId,
        metadata: { reason: reason?.trim().slice(0, 500) || null, bulk: true },
      }, tx);
    }
  });
  return ids.length;
}

export async function bulkRequestOrganizerAccountDeletion(
  actor: Actor,
  userIds: string[],
  confirmation: string,
  reason?: string,
) {
  assertAdmin(actor);
  const ids = validatedOrganizerIds(userIds);
  if (confirmation.trim() !== `DELETE ${ids.length}`) {
    throw new AppError("INVALID_INPUT", `Type DELETE ${ids.length} exactly to confirm this action.`);
  }
  const targets = await db.user.findMany({
    where: { id: { in: ids }, role: "HOST" },
    select: { id: true, deletedAt: true },
  });
  if (targets.length !== ids.length) throw new AppError("NOT_FOUND", "One or more selected organizer accounts are unavailable.");
  if (targets.some((target) => target.deletedAt)) {
    throw new AppError("CONFLICT", "One or more selected accounts are already scheduled for deletion. Refresh the list.");
  }

  const deletedAt = new Date();
  const deadline = restoreDeadline(deletedAt);
  await db.$transaction(async (tx) => {
    const updated = await tx.user.updateMany({
      where: { id: { in: ids }, role: "HOST", deletedAt: null },
      data: { deletedAt },
    });
    if (updated.count !== ids.length) throw new AppError("CONFLICT", "One or more accounts changed. Refresh the list and try again.");
    await tx.session.deleteMany({ where: { userId: { in: ids } } });
    for (const userId of ids) {
      await writeAudit({
        userId: actor.id,
        action: "ACCOUNT_DELETION_REQUESTED",
        entityType: "User",
        entityId: userId,
        metadata: {
          initiatedBy: "ADMIN",
          reason: reason?.trim().slice(0, 500) || null,
          restoreDeadline: deadline.toISOString(),
          bulk: true,
        },
      }, tx);
    }
  });
  return ids.length;
}

export async function requestOrganizerAccountDeletion(
  actor: Actor,
  userId: string,
  confirmationEmail: string,
  reason?: string,
) {
  assertAdmin(actor);
  const target = await db.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true, email: true, deletedAt: true },
  });
  if (!target || target.role !== "HOST") throw new AppError("NOT_FOUND", "Organizer not found.");
  if (target.deletedAt) throw new AppError("CONFLICT", "This organizer account is already scheduled for deletion.");
  if (confirmationEmail.trim().toLowerCase() !== target.email.toLowerCase()) {
    throw new AppError("INVALID_INPUT", "Enter the organizer’s email address exactly to confirm.");
  }

  const deletedAt = new Date();
  const deadline = restoreDeadline(deletedAt);
  await db.$transaction(async (tx) => {
    const updated = await tx.user.updateMany({
      where: { id: userId, role: "HOST", deletedAt: null },
      data: { deletedAt },
    });
    if (updated.count !== 1) throw new AppError("CONFLICT", "This organizer account changed. Refresh and try again.");
    await tx.session.deleteMany({ where: { userId } });
    await writeAudit({
      userId: actor.id,
      action: "ACCOUNT_DELETION_REQUESTED",
      entityType: "User",
      entityId: userId,
      metadata: {
        initiatedBy: "ADMIN",
        reason: reason?.trim().slice(0, 500) || null,
        restoreDeadline: deadline.toISOString(),
      },
    }, tx);
  });
}

/** Every event on the platform, with its organizer. Read-only oversight. */
export async function listAllEvents(
  actor: Actor,
  opts: { q?: string; status?: EventStatus; page?: number; pageSize?: number } = {},
) {
  assertAdmin(actor);
  const pageSize = opts.pageSize ?? 25;
  const page = Math.max(1, opts.page ?? 1);
  const q = opts.q?.trim();
  const where: Prisma.EventWhereInput = {
    ...(opts.status ? { status: opts.status } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { createdBy: { name: { contains: q, mode: "insensitive" } } },
            { createdBy: { email: { contains: q.toLowerCase() } } },
          ],
        }
      : {}),
  };
  const [total, itemsRaw] = await Promise.all([
    db.event.count({ where }),
    db.event.findMany({
      where,
      orderBy: { date: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        createdBy: { select: { id: true, name: true, suspendedAt: true, organizerProfile: { select: { slug: true } } } },
        _count: { select: { registrations: GOING_ONLY, certificates: true, days: true } },
      },
    }),
  ]);
  return { total, page, pageSize, items: await withPresentCounts(itemsRaw) };
}

export async function getAdminEventDetail(actor: Actor, eventId: string) {
  assertAdmin(actor);
  const event = await db.event.findUnique({
    where: { id: eventId },
    include: {
      createdBy: { select: { id: true, name: true, email: true, suspendedAt: true, organizerProfile: { select: { slug: true } } } },
      certificateTemplate: { select: { id: true, name: true } },
      completionTemplate: { select: { id: true, name: true } },
      days: { orderBy: { dayNumber: "asc" } },
    },
  });
  if (!event) throw new AppError("NOT_FOUND", "Event not found.");
  const [stats, activity] = await Promise.all([
    getEventStats(eventId),
    db.auditLog.findMany({
      where: { entityId: eventId },
      orderBy: { createdAt: "desc" },
      take: 10,
      include: { user: { select: { name: true } } },
    }),
  ]);
  return { event, stats, activity };
}
