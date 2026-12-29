import { db } from "@/lib/db/client";
import { AppError } from "@/lib/errors";
import { generateToken } from "@/lib/security/tokens";
import { deriveCertificateCode, eventInputSchema, slugify, type EventInput } from "@/lib/validation/event";
import { formatDateOnly, orderDays } from "@/lib/events/schedule";
import { completionOffered, validateMinDays } from "@/lib/certificates/completion";
import { assertEventAccess, assertTemplateAccess, type Actor } from "@/lib/auth/access";
import { assertTransition } from "@/features/events/state";
import { countPresentPeople, findEvents, getEventStats, GOING_ONLY, withPresentCounts } from "@/server/repositories/event.repository";
import { writeAudit } from "./audit.service";
import { refreshOrganizerAchievementsForEvent, refreshParticipantAchievementsForEvent } from "./reputation.service";
import { ensureOrganizerProfile } from "./organizer-profile.service";
import { reconcileCompletionSettings, syncAttendanceState } from "./event-days";
import { DEFAULT_TICKET_NAME } from "@/lib/registration/tickets";
import { Prisma, type EventStatus } from "@/generated/prisma/client";

function parseInput(raw: unknown) {
  const parsed = eventInputSchema.safeParse(raw);
  if (!parsed.success) {
    throw new AppError("INVALID_INPUT", parsed.error.issues[0]?.message ?? "Invalid event details.");
  }
  return parsed.data;
}

/** The event's own date and times mirror its first day, so lists and public pages need no join. */
function firstDayFields(days: ReturnType<typeof orderDays>) {
  const first = days[0];
  return { date: first.date, startTime: first.startTime, endTime: first.endTime };
}

export async function createEvent(actor: Actor, raw: unknown) {
  const input = parseInput(raw);
  // The event's public URL lives under the organizer's public page, so make sure one exists.
  await ensureOrganizerProfile(actor);
  const certificateCode = input.certificateCode ?? deriveCertificateCode(input.name);
  const base = slugify(input.name);
  const days = orderDays(input.days);
  const checkInMode = input.checkInMode ?? "EVENT_LINK";

  for (let attempt = 0; attempt < 5; attempt++) {
    const slug = attempt === 0 ? base : `${base}-${generateToken(4).toLowerCase()}`;
    try {
      return await db.$transaction(async (tx) => {
        const event = await tx.event.create({
          data: {
            name: input.name,
            slug,
            description: input.description,
            ...firstDayFields(days),
            location: input.location,
            category: input.category,
            certificateCode,
            checkInMode,
            attendanceToken: generateToken(10),
            createdById: actor.id,
            days: {
              create: days.map((d) => ({
                dayNumber: d.dayNumber,
                date: d.date,
                label: d.label,
                startTime: d.startTime,
                endTime: d.endTime,
                // Per-day links exist only in that mode, so a leaked event link can never reach them.
                attendanceToken: checkInMode === "DAY_LINKS" ? generateToken(10) : null,
              })),
            },
            // Every event has at least one ticket type; imports and the registration form use it.
            ticketTypes: { create: { name: DEFAULT_TICKET_NAME, position: 0 } },
          },
          include: { days: { orderBy: { dayNumber: "asc" } } },
        });
        await writeAudit(
          {
            userId: actor.id,
            action: "EVENT_CREATED",
            entityType: "Event",
            entityId: event.id,
            metadata: { name: event.name, days: days.length, checkInMode },
          },
          tx,
        );
        return event;
      });
    } catch (e) {
      // Slug or token collision: retry with a fresh suffix and fresh tokens.
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") continue;
      throw e;
    }
  }
  throw new AppError("CONFLICT", "Could not create the event. Please try again.");
}

/**
 * Edit an event's details and schedule. Days are matched by id: an entry with an id updates that day, an
 * entry without one adds a day, and an existing day that is left out is removed. A day that already has
 * check-ins or certificates can never be removed.
 */
export async function updateEvent(actor: Actor, eventId: string, raw: unknown) {
  await assertEventAccess(actor, eventId);
  const input = parseInput(raw);

  return db.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Event" WHERE "id" = ${eventId} FOR UPDATE`;
      const event = await tx.event.findUniqueOrThrow({
        where: { id: eventId },
        include: {
          days: {
            orderBy: { dayNumber: "asc" },
            include: { _count: { select: { attendances: true, certificates: true } } },
          },
        },
      });
      const existing = event.days;
      if (input.category !== event.category) {
        const hasAttendance = await tx.attendance.count({ where: { eventId } });
        if (hasAttendance || event.status === "COMPLETED" || event.status === "CANCELLED") {
          throw new AppError("CONFLICT", "An event category cannot change after attendance has been recorded or the event has ended.");
        }
      }

      const desired = resolveDesiredDays(input, existing.map((d) => d.id));
      const keptIds = new Set(desired.filter((d) => d.id).map((d) => d.id as string));
      const removed = existing.filter((d) => !keptIds.has(d.id));
      for (const day of removed) {
        if (day._count.attendances > 0 || day._count.certificates > 0) {
          throw new AppError(
            "CONFLICT",
            `Day ${day.dayNumber} already has check-ins or certificates, so it cannot be removed.`,
          );
        }
      }

      const ordered = orderDays(desired);
      const changes = { added: 0, removed: removed.length, changed: 0 };

      if (removed.length) await tx.eventDay.deleteMany({ where: { id: { in: removed.map((d) => d.id) } } });

      // Renumbering can briefly collide with (eventId, dayNumber), so park the kept days on unique negative numbers first.
      const kept = ordered.filter((d) => d.id);
      for (const [index, day] of kept.entries()) {
        await tx.eventDay.update({ where: { id: day.id as string }, data: { dayNumber: -(index + 1) } });
      }
      for (const day of kept) {
        const before = existing.find((d) => d.id === day.id)!;
        const same =
          before.dayNumber === day.dayNumber &&
          formatDateOnly(before.date) === formatDateOnly(day.date) &&
          before.label === day.label &&
          before.startTime === day.startTime &&
          before.endTime === day.endTime;
        if (!same) changes.changed++;
        await tx.eventDay.update({
          where: { id: day.id as string },
          data: { dayNumber: day.dayNumber, date: day.date, label: day.label, startTime: day.startTime, endTime: day.endTime },
        });
      }
      for (const day of ordered.filter((d) => !d.id)) {
        changes.added++;
        await tx.eventDay.create({
          data: {
            eventId,
            dayNumber: day.dayNumber,
            date: day.date,
            label: day.label,
            startTime: day.startTime,
            endTime: day.endTime,
            attendanceToken: event.checkInMode === "DAY_LINKS" ? generateToken(10) : null,
          },
        });
      }

      const updated = await tx.event.update({
        where: { id: eventId },
        data: {
          name: input.name,
          description: input.description,
          location: input.location,
          category: input.category,
          ...firstDayFields(ordered),
          ...(input.certificateCode ? { certificateCode: input.certificateCode } : {}),
          ...reconcileCompletionSettings(event, ordered.length),
        },
      });
      await syncAttendanceState(tx, eventId); // a removed day may have been the one that was open

      await writeAudit(
        {
          userId: actor.id,
          action: "EVENT_UPDATED",
          entityType: "Event",
          entityId: eventId,
          metadata: { fields: "details", days: ordered.length, ...changes },
        },
        tx,
      );
      return tx.event.findUniqueOrThrow({ where: { id: updated.id }, include: { days: { orderBy: { dayNumber: "asc" } } } });
    },
    { timeout: 30_000, maxWait: 10_000 },
  );
}

/**
 * The days an edit asks for. The one-date shorthand edits the event's only day in place; for an event
 * with several days an explicit schedule is required, so a stray shorthand cannot collapse it.
 */
function resolveDesiredDays(input: EventInput, existingIds: string[]) {
  if (input.legacySingleDay) {
    if (existingIds.length !== 1) {
      throw new AppError("INVALID_INPUT", "This event has several days. Edit its schedule instead of a single date.");
    }
    return input.days.map((d) => ({ ...d, id: existingIds[0] }));
  }
  const known = new Set(existingIds);
  for (const day of input.days) {
    if (day.id && !known.has(day.id)) throw new AppError("INVALID_INPUT", "One of the days does not belong to this event.");
  }
  const ids = input.days.map((d) => d.id).filter(Boolean);
  if (new Set(ids).size !== ids.length) throw new AppError("INVALID_INPUT", "A day was listed twice.");
  return input.days;
}

export async function getEvent(actor: Actor, eventId: string) {
  await assertEventAccess(actor, eventId);
  const event = await db.event.findUnique({
    where: { id: eventId },
    include: {
      days: {
        orderBy: { dayNumber: "asc" },
        // Days with check-ins or certificates are locked: they cannot be removed from the schedule.
        include: { 
          _count: { select: { attendances: true, certificates: true } },
          certificateTemplate: { select: { templateId: true } },
        },
      },
      certificateTemplate: { select: { id: true, name: true } },
      completionTemplate: { select: { id: true, name: true } },
    },
  });
  if (!event) throw new AppError("NOT_FOUND", "Event not found.");
  return event;
}

export async function getEventWithStats(actor: Actor, eventId: string) {
  const event = await getEvent(actor, eventId);
  return { event, stats: await getEventStats(eventId) };
}

export async function listEvents(actor: Actor, opts: { page?: number; pageSize?: number; q?: string } = {}) {
  const pageSize = opts.pageSize ?? 20;
  const page = Math.max(1, opts.page ?? 1);
  const q = opts.q?.trim();
  const where: Prisma.EventWhereInput = {
    ...(actor.role === "ADMIN" ? {} : { createdById: actor.id }),
    ...(q ? { name: { contains: q, mode: "insensitive" } } : {}),
  };
  const { total, events } = await findEvents(where, (page - 1) * pageSize, pageSize);
  return { total, page, pageSize, events };
}

/** Manual workflow moves (publish, mark ongoing, complete, …). Attendance has its own functions. */
export async function transitionEvent(actor: Actor, eventId: string, to: EventStatus) {
  await assertEventAccess(actor, eventId);
  if (to === "ATTENDANCE_OPEN" || to === "ATTENDANCE_CLOSED") {
    throw new AppError("INVALID_TRANSITION", "Use the attendance controls to open or close attendance.");
  }
  const updated = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Event" WHERE "id" = ${eventId} FOR UPDATE`;
    const event = await tx.event.findUniqueOrThrow({ where: { id: eventId } });
    assertTransition(event.status, to);
    // Completion, cancellation, and returning to draft close every check-in day.
    const closesAttendance = to === "COMPLETED" || to === "CANCELLED" || to === "DRAFT";
    if (closesAttendance) await tx.eventDay.updateMany({ where: { eventId }, data: { attendanceStatus: "CLOSED" } });
    const transitionedAt = new Date();
    if (to === "COMPLETED") {
      // This immutable per-registration snapshot is the denominator for future attendance-quality metrics.
      // It deliberately is not backfilled for old completed events whose historical confirmed roster is unknown.
      await tx.$executeRaw(Prisma.sql`
        UPDATE "Registration" r
        SET "attendanceEligibleAt" = ${transitionedAt}
        WHERE r."eventId" = ${eventId} AND r."status" = 'GOING' AND r."attendanceEligibleAt" IS NULL
          AND EXISTS (
            SELECT 1 FROM "registration_day" rd
            WHERE rd."registrationId" = r."id"
          )
      `);
    }
    const updated = await tx.event.update({
      where: { id: eventId },
      data: {
        status: to,
        ...(closesAttendance ? { attendanceStatus: "CLOSED" } : {}),
        ...(to === "COMPLETED" ? { completedAt: transitionedAt } : {}),
        ...(to === "CANCELLED" ? { cancelledAt: transitionedAt } : {}),
      },
    });
    await writeAudit(
      {
        userId: actor.id,
        action: "EVENT_UPDATED",
        entityType: "Event",
        entityId: eventId,
        metadata: { statusFrom: event.status, statusTo: to },
      },
      tx,
    );
    return updated;
  });
  if (to === "COMPLETED" || to === "CANCELLED") await refreshParticipantAchievementsForEvent(eventId);
  if (to === "COMPLETED" || to === "CANCELLED" || to === "DRAFT") await refreshOrganizerAchievementsForEvent(eventId);
  return updated;
}

export interface DayCertificateSettings {
  enabled: boolean;
  templateId: string | null;
}

export interface CompletionCertificateSettings {
  enabled: boolean;
  templateId: string | null;
  /** Days that must be attended. null means every day. */
  minDays: number | null;
}

async function assertUsableTemplate(actor: Actor, templateId: string | null) {
  if (!templateId) return;
  const template = await db.certificateTemplate.findUnique({ where: { id: templateId }, select: { createdById: true } });
  assertTemplateAccess(actor, template);
}

/**
 * Decide what participants can earn. The two switches are independent, so an organizer may offer day
 * certificates, a completion certificate, both, or neither. Pass only the part you want to change.
 * `{ enabled, templateId }` on its own is the original one-certificate shape and means the day certificate.
 */
export async function updateCertificateSettings(
  actor: Actor,
  eventId: string,
  settings: {
    day?: DayCertificateSettings;
    completion?: CompletionCertificateSettings;
    dayTemplates?: Record<string, string | null>;
    /** @deprecated original shape, same as `day`. */
    enabled?: boolean;
    templateId?: string | null;
  },
) {
  await assertEventAccess(actor, eventId);
  const day: DayCertificateSettings | undefined =
    settings.day ?? (settings.enabled !== undefined ? { enabled: settings.enabled, templateId: settings.templateId ?? null } : undefined);
  const completion = settings.completion;
  const dayTemplates = settings.dayTemplates;
  
  if (!day && !completion && !dayTemplates) throw new AppError("INVALID_INPUT", "Nothing to change.");

  const totalDays = await db.eventDay.count({ where: { eventId } });

  if (day) {
    await assertUsableTemplate(actor, day.templateId);
    if (day.enabled && !day.templateId && !dayTemplates) {
      throw new AppError("INVALID_INPUT", "Select a certificate template before turning on day certificates.");
    }
  }
  
  // Validate per-day templates
  if (dayTemplates) {
    for (const templateId of Object.values(dayTemplates)) {
      if (templateId) {
        await assertUsableTemplate(actor, templateId);
      }
    }
  }
  
  if (completion) {
    await assertUsableTemplate(actor, completion.templateId);
    const wantsCompletion = completion.enabled || completion.templateId || completion.minDays != null;
    if (wantsCompletion && !completionOffered(totalDays)) {
      throw new AppError("INVALID_INPUT", "A completion certificate needs an event with at least two days.");
    }
    const minDaysError = validateMinDays(completion.minDays, totalDays);
    if (minDaysError) throw new AppError("INVALID_INPUT", minDaysError);
    if (completion.enabled && !completion.templateId) {
      throw new AppError("INVALID_INPUT", "Select a certificate template before turning on the completion certificate.");
    }
  }

  return db.$transaction(async (tx) => {
    const event = await tx.event.update({
      where: { id: eventId },
      data: {
        ...(day ? { certificateEnabled: day.enabled, certificateTemplateId: day.templateId } : {}),
        ...(completion
          ? {
              completionEnabled: completion.enabled,
              completionTemplateId: completion.templateId,
              completionMinDays: completion.minDays,
            }
          : {}),
      },
    });
    
    // Handle per-day certificate templates
    if (dayTemplates) {
      for (const [dayId, templateId] of Object.entries(dayTemplates)) {
        if (templateId) {
          // Upsert: create or update the DayCertificateTemplate
          await tx.dayCertificateTemplate.upsert({
            where: { dayId },
            create: { dayId, templateId },
            update: { templateId },
          });
        } else {
          // Remove the day-specific template if templateId is null
          await tx.dayCertificateTemplate.deleteMany({ where: { dayId } });
        }
      }
    }
    
    await writeAudit(
      {
        userId: actor.id,
        action: "EVENT_UPDATED",
        entityType: "Event",
        entityId: eventId,
        metadata: {
          ...(day ? { certificateEnabled: day.enabled, templateId: day.templateId } : {}),
          ...(completion
            ? { completionEnabled: completion.enabled, completionTemplateId: completion.templateId, completionMinDays: completion.minDays }
            : {}),
          ...(dayTemplates ? { dayTemplates: Object.keys(dayTemplates).length } : {}),
        },
      },
      tx,
    );
    return event;
  });
}

/** The organizer's own dashboard numbers. (The platform admin has getPlatformSummary.) */
export async function getDashboardSummary(actor: Actor) {
  const scope: Prisma.EventWhereInput = actor.role === "ADMIN" ? {} : { createdById: actor.id };
  const templateScope = actor.role === "ADMIN" ? {} : { createdById: actor.id };
  const [events, participants, attendance, certificates, templates, recentRaw, liveRaw] = await Promise.all([
    db.event.count({ where: scope }),
    db.registration.count({ where: { event: scope, status: "GOING" } }),
    // People who attended, counted once per event (not once per day).
    countPresentPeople(actor.role === "ADMIN" ? undefined : actor.id),
    db.certificate.count({ where: { event: scope } }),
    db.certificateTemplate.count({ where: templateScope }),
    db.event.findMany({
      where: scope,
      orderBy: { createdAt: "desc" },
      take: 6,
      include: { _count: { select: { registrations: GOING_ONLY, certificates: true, days: true } } },
    }),
    db.event.findMany({
      where: { ...scope, attendanceStatus: "OPEN" },
      orderBy: { date: "desc" },
      take: 5,
      include: {
        _count: { select: { registrations: GOING_ONLY, days: true } },
        days: { where: { attendanceStatus: "OPEN" }, orderBy: { dayNumber: "asc" }, select: { id: true, dayNumber: true, label: true } },
      },
    }),
  ]);
  const [recent, live] = await Promise.all([withPresentCounts(recentRaw), withPresentCounts(liveRaw)]);
  return { events, participants, attendance, certificates, templates, recent, live };
}
