import { db } from "@/lib/db/client";
import { AppError } from "@/lib/errors";
import { enforceRateLimit, RATE_LIMITS } from "@/lib/security/rate-limit";
import { generateToken } from "@/lib/security/tokens";
import { emailSchema, normalizeEmail } from "@/lib/validation/email";
import { assertEventAccess, type Actor } from "@/lib/auth/access";
import { isOwnerInactive, OWNER_STATE_SELECT } from "@/lib/auth/account-state";
import { assertTransition } from "@/features/events/state";
import { getEventStats } from "@/server/repositories/event.repository";
import { writeAudit } from "./audit.service";
import { syncAttendanceState } from "./event-days";
import { isLiveCodeValid } from "@/lib/security/checkin-code";
import { refreshReputationAfterAttendance } from "@/server/services/reputation.service";
import { Prisma, type CheckInMode } from "@/generated/prisma/client";

const TOKEN_PATTERN = /^[A-Za-z0-9]{8,32}$/;

const dayName = (d: { dayNumber: number; label: string | null }) => (d.label ? `Day ${d.dayNumber} (${d.label})` : `Day ${d.dayNumber}`);

/** Which day an organizer means. A one-day event needs no choice; a multi-day event does. */
async function pickDay(eventId: string, dayId?: string) {
  const days = await db.eventDay.findMany({ where: { eventId }, orderBy: { dayNumber: "asc" } });
  if (dayId) {
    const day = days.find((d) => d.id === dayId);
    if (!day) throw new AppError("NOT_FOUND", "That day does not belong to this event.");
    return { day, days };
  }
  if (days.length === 1) return { day: days[0], days };
  throw new AppError("INVALID_INPUT", "Choose which day.");
}

// ───────── Opening and closing a day ─────────

/**
 * Open check-in for one day. With a whole-event link only one day can be open at a time (the link checks
 * people into whichever day is open); with per-day links days may be open in parallel.
 */
export async function openAttendance(actor: Actor, eventId: string, dayId?: string) {
  await assertEventAccess(actor, eventId);
  const { day } = await pickDay(eventId, dayId);
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Event" WHERE "id" = ${eventId} FOR UPDATE`;
    const event = await tx.event.findUniqueOrThrow({ where: { id: eventId } });
    const current = await tx.eventDay.findUniqueOrThrow({ where: { id: day.id } });
    if (current.attendanceStatus === "OPEN") throw new AppError("INVALID_TRANSITION", `${dayName(current)} is already open.`);

    // Name the day that is in the way before falling back to the generic status rule, which would just say "not allowed".
    if (event.checkInMode === "EVENT_LINK") {
      const other = await tx.eventDay.findFirst({ where: { eventId, attendanceStatus: "OPEN", id: { not: day.id } } });
      if (other) {
        throw new AppError("CONFLICT", `${dayName(other)} is still open. Close it before opening ${dayName(current)}.`);
      }
    }
    // Another day already being open is fine in per-day mode, so ATTENDANCE_OPEN -> ATTENDANCE_OPEN is allowed there.
    if (!(event.status === "ATTENDANCE_OPEN" && event.checkInMode === "DAY_LINKS")) {
      assertTransition(event.status, "ATTENDANCE_OPEN");
    }
    await tx.eventDay.update({ where: { id: day.id }, data: { attendanceStatus: "OPEN" } });
    await syncAttendanceState(tx, eventId);
    await writeAudit(
      {
        userId: actor.id,
        action: "ATTENDANCE_OPENED",
        entityType: "Event",
        entityId: eventId,
        metadata: { dayId: day.id, dayNumber: day.dayNumber },
      },
      tx,
    );
    return tx.event.findUniqueOrThrow({ where: { id: eventId } });
  });
}

/** Close one day. With no day given, closes whatever is open (all open days). */
export async function closeAttendance(actor: Actor, eventId: string, dayId?: string) {
  await assertEventAccess(actor, eventId);
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Event" WHERE "id" = ${eventId} FOR UPDATE`;
    const open = await tx.eventDay.findMany({
      where: { eventId, attendanceStatus: "OPEN", ...(dayId ? { id: dayId } : {}) },
      orderBy: { dayNumber: "asc" },
    });
    if (dayId && open.length === 0) {
      const exists = await tx.eventDay.findFirst({ where: { id: dayId, eventId }, select: { id: true } });
      if (!exists) throw new AppError("NOT_FOUND", "That day does not belong to this event.");
    }
    if (open.length === 0) throw new AppError("INVALID_TRANSITION", "Attendance is not open.");

    await tx.eventDay.updateMany({ where: { id: { in: open.map((d) => d.id) } }, data: { attendanceStatus: "CLOSED" } });
    await syncAttendanceState(tx, eventId);
    for (const day of open) {
      await writeAudit(
        {
          userId: actor.id,
          action: "ATTENDANCE_CLOSED",
          entityType: "Event",
          entityId: eventId,
          metadata: { dayId: day.id, dayNumber: day.dayNumber },
        },
        tx,
      );
    }
    return tx.event.findUniqueOrThrow({ where: { id: eventId } });
  });
}

/**
 * Switch between one link for the whole event and a link per day. Only possible while nothing is open,
 * so nobody is mid-check-in when links change. The old links stop working immediately.
 */
export async function setCheckInMode(actor: Actor, eventId: string, mode: CheckInMode) {
  await assertEventAccess(actor, eventId);
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Event" WHERE "id" = ${eventId} FOR UPDATE`;
    const event = await tx.event.findUniqueOrThrow({ where: { id: eventId }, include: { days: true } });
    if (event.checkInMode === mode) return event;
    if (event.days.some((d) => d.attendanceStatus === "OPEN")) {
      throw new AppError("CONFLICT", "Close check-in on every day before changing how people check in.");
    }
    if (mode === "DAY_LINKS") {
      for (const day of event.days.filter((d) => !d.attendanceToken)) {
        await tx.eventDay.update({ where: { id: day.id }, data: { attendanceToken: generateToken(10) } });
      }
    } else {
      await tx.eventDay.updateMany({ where: { eventId }, data: { attendanceToken: null } });
    }
    const updated = await tx.event.update({ where: { id: eventId }, data: { checkInMode: mode } });
    await writeAudit(
      {
        userId: actor.id,
        action: "EVENT_UPDATED",
        entityType: "Event",
        entityId: eventId,
        metadata: { checkInModeFrom: event.checkInMode, checkInModeTo: mode },
      },
      tx,
    );
    return updated;
  });
}

/** Require (or stop requiring) the live, rotating code from the check-in screen. */
export async function setCheckInLiveCode(actor: Actor, eventId: string, on: boolean) {
  await assertEventAccess(actor, eventId);
  return db.$transaction(async (tx) => {
    const event = await tx.event.findUniqueOrThrow({ where: { id: eventId }, select: { checkInLiveCode: true } });
    if (event.checkInLiveCode === on) return;
    await tx.event.update({ where: { id: eventId }, data: { checkInLiveCode: on } });
    await writeAudit(
      { userId: actor.id, action: "EVENT_UPDATED", entityType: "Event", entityId: eventId, metadata: { checkInLiveCode: on } },
      tx,
    );
  });
}

// ───────── Check-in links ─────────

/**
 * Turns a check-in token into the event and day it points at.
 *   whole-event link: only valid in EVENT_LINK mode; the day is whichever one is open (or none)
 *   per-day link:     only valid in DAY_LINKS mode; the day is that day
 * Any other combination is "no such link", so a link from one mode never works in the other.
 */
async function resolveCheckInToken(token: string) {
  const eventSelect = {
    id: true,
    name: true,
    date: true,
    startTime: true,
    endTime: true,
    location: true,
    checkInMode: true,
    checkInLiveCode: true,
    createdBy: { select: OWNER_STATE_SELECT },
    days: { orderBy: { dayNumber: "asc" as const } },
  } satisfies Prisma.EventSelect;

  const byEvent = await db.event.findUnique({ where: { attendanceToken: token }, select: eventSelect });
  if (byEvent) {
    if (byEvent.checkInMode !== "EVENT_LINK") return null;
    return { event: byEvent, day: byEvent.days.find((d) => d.attendanceStatus === "OPEN") ?? null };
  }
  const byDay = await db.eventDay.findUnique({ where: { attendanceToken: token }, select: { id: true, event: { select: eventSelect } } });
  if (!byDay || byDay.event.checkInMode !== "DAY_LINKS") return null;
  return { event: byDay.event, day: byDay.event.days.find((d) => d.id === byDay.id) ?? null };
}

/**
 * Public lookup used by the attendance page. Exposes only non-sensitive event and day details.
 * `liveCodeOk` is false when the event needs the live QR code and the link has none (or an old one).
 */
export async function getEventForAttendance(token: string, liveCode?: string | null) {
  if (!TOKEN_PATTERN.test(token)) return null;
  const target = await resolveCheckInToken(token);
  if (!target) return null;
  const { event, day } = target;
  const open = Boolean(day && day.attendanceStatus === "OPEN" && !isOwnerInactive(event.createdBy));
  return {
    liveCodeRequired: event.checkInLiveCode,
    liveCodeOk: !event.checkInLiveCode || isLiveCodeValid(token, liveCode),
    name: event.name,
    date: day?.date ?? event.date,
    startTime: day?.startTime ?? event.startTime,
    endTime: day?.endTime ?? event.endTime,
    location: event.location,
    // A suspended organizer's page looks closed, like any other closed event.
    attendanceStatus: open ? ("OPEN" as const) : ("CLOSED" as const),
    totalDays: event.days.length,
    day: day ? { dayNumber: day.dayNumber, label: day.label, date: day.date } : null,
  };
}

/**
 * Participant self check-in. The server alone decides eligibility:
 * token -> event and day -> day open -> email -> participant -> registered for THIS event -> not already checked in on this day.
 */
export async function markAttendance(token: string, emailInput: string, ctx: { ip: string; liveCode?: string | null }) {
  await enforceRateLimit(RATE_LIMITS.attendance, ctx.ip);

  if (!TOKEN_PATTERN.test(token)) throw new AppError("ATTENDANCE_INVALID_LINK", "Invalid attendance link.");
  const target = await resolveCheckInToken(token);
  if (!target) throw new AppError("ATTENDANCE_INVALID_LINK", "Invalid attendance link.");
  const { event, day } = target;
  // A suspended or deleted organizer's check-in is switched off without touching the event's own state.
  if (!day || day.attendanceStatus !== "OPEN" || isOwnerInactive(event.createdBy)) {
    throw new AppError("ATTENDANCE_CLOSED", "Attendance is currently closed.");
  }
  // Live code on: only someone looking at the check-in screen right now has a valid code (F-05).
  if (event.checkInLiveCode && !isLiveCodeValid(token, ctx.liveCode)) {
    throw new AppError("ATTENDANCE_CODE_EXPIRED", "Scan the QR code on the check-in screen at the venue to check in.");
  }

  const parsed = emailSchema.safeParse(emailInput);
  if (!parsed.success) throw new AppError("INVALID_INPUT", "Enter a valid email address.");
  const email = parsed.data;
  await enforceRateLimit(RATE_LIMITS.attendanceEmail, `${day.id}:${email}`);

  // Only GOING guests can check in. Pending, waitlisted and not-going guests get the same answer as
  // unknown emails, so check-in cannot be used to discover who applied.
  const registration = await db.registration.findFirst({
    where: { 
      eventId: event.id, 
      status: "GOING", 
      participant: { email },
      // NEW: Verify participant is registered for this specific day
      registeredDays: {
        some: { dayId: day.id }
      }
    },
    select: { participantId: true },
  });
  if (!registration) throw new AppError("NOT_REGISTERED", "This email is not registered for this event.");

  try {
    await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Event" WHERE "id" = ${event.id} FOR UPDATE`;
      const currentEvent = await tx.event.findUniqueOrThrow({ where: { id: event.id }, select: { status: true } });
      const currentDay = await tx.eventDay.findFirst({ where: { id: day.id, eventId: event.id, attendanceStatus: "OPEN" }, select: { id: true } });
      if (!currentDay || currentEvent.status === "CANCELLED" || currentEvent.status === "COMPLETED" || currentEvent.status === "DRAFT") {
        throw new AppError("ATTENDANCE_CLOSED", "Attendance is currently closed.");
      }
      const eligible = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        SELECT r."id" FROM "Registration" r
        WHERE r."eventId" = ${event.id} AND r."participantId" = ${registration.participantId} AND r."status" = 'GOING'
          AND EXISTS (SELECT 1 FROM "registration_day" rd WHERE rd."registrationId" = r."id" AND rd."dayId" = ${day.id})
        FOR UPDATE OF r
      `);
      if (!eligible.length) throw new AppError("NOT_REGISTERED", "This email is not registered for this event.");
      const record = await tx.attendance.create({
        data: { eventId: event.id, dayId: day.id, participantId: registration.participantId, status: "PRESENT" },
      });
      await writeAudit(
        {
          userId: null,
          action: "ATTENDANCE_SELF_CHECKED_IN",
          entityType: "Attendance",
          entityId: record.id,
          metadata: { eventId: event.id, dayId: day.id, participantId: registration.participantId, ip: ctx.ip, liveCode: event.checkInLiveCode },
        },
        tx,
      );
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      throw new AppError("ALREADY_CHECKED_IN", "Your attendance has already been recorded.");
    }
    throw e;
  }
  await refreshReputationAfterAttendance(event.id, [registration.participantId]);
  return { eventName: event.name, dayNumber: day.dayNumber, totalDays: event.days.length, dayLabel: day.label };
}

// ───────── Reading attendance ─────────

export type AttendanceFilter = "all" | "present" | "absent" | "complete" | "partial";

/**
 * The attendance table. Without a day it looks across the whole event ("attended at least one day",
 * "attended every day", ...). With a day it is about that day alone.
 */
export async function getAttendance(
  actor: Actor,
  eventId: string,
  opts: { q?: string; filter?: AttendanceFilter; dayId?: string; page?: number; pageSize?: number } = {},
) {
  await assertEventAccess(actor, eventId);
  const pageSize = opts.pageSize ?? 25;
  const page = Math.max(1, opts.page ?? 1);
  const q = opts.q?.trim();

  const days = await db.eventDay.findMany({ where: { eventId }, orderBy: { dayNumber: "asc" } });
  const selected = opts.dayId ? days.find((d) => d.id === opts.dayId) : undefined;
  if (opts.dayId && !selected) throw new AppError("NOT_FOUND", "That day does not belong to this event.");

  // Who has attended: on the chosen day, or on any/every day of the event.
  const counts = await db.attendance.groupBy({
    by: ["participantId"],
    where: { eventId, status: "PRESENT", ...(selected ? { dayId: selected.id } : {}) },
    _count: { _all: true },
  });
  const attendedIds = counts.map((c) => c.participantId);
  const completeIds = selected ? attendedIds : counts.filter((c) => c._count._all >= days.length).map((c) => c.participantId);
  const completeSet = new Set(completeIds);

  let participantFilter: Prisma.StringFilter | undefined;
  switch (opts.filter) {
    case "present":
      participantFilter = { in: attendedIds };
      break;
    case "absent":
      participantFilter = { notIn: attendedIds };
      break;
    case "complete":
      participantFilter = { in: completeIds };
      break;
    case "partial":
      participantFilter = { in: attendedIds.filter((id) => !completeSet.has(id)) };
      break;
  }

  const where: Prisma.RegistrationWhereInput = {
    eventId,
    status: "GOING",
    // NEW: Filter by registered days
    ...(selected ? {
      // Show only participants registered for this specific day
      registeredDays: {
        some: { dayId: selected.id }
      }
    } : {
      // All days view: show anyone registered for any day
      registeredDays: {
        some: {}
      }
    }),
    ...(participantFilter ? { participantId: participantFilter } : {}),
    ...(q
      ? {
          AND: [
            {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { participant: { email: { contains: normalizeEmail(q) } } },
                { organization: { contains: q, mode: "insensitive" } },
              ],
            },
          ],
        }
      : {}),
  };

  const [total, regs, stats] = await Promise.all([
    db.registration.count({ where }),
    db.registration.findMany({
      where,
      orderBy: [{ name: "asc" }, { id: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      // Details are this event's own; only the email comes from the shared participant row.
      include: { 
        participant: { select: { email: true } },
        registeredDays: { 
          select: { dayId: true },
          orderBy: { day: { dayNumber: "asc" } }
        }
      },
    }),
    getEventStats(eventId),
  ]);

  const records = await db.attendance.findMany({
    where: { eventId, status: "PRESENT", participantId: { in: regs.map((r) => r.participantId) } },
    select: { participantId: true, dayId: true, checkedInAt: true },
  });
  const byParticipant = new Map<string, typeof records>();
  for (const r of records) byParticipant.set(r.participantId, [...(byParticipant.get(r.participantId) ?? []), r]);

  return {
    total,
    page,
    pageSize,
    stats,
    days: days.map((d) => ({
      id: d.id,
      dayNumber: d.dayNumber,
      label: d.label,
      date: d.date,
      attendanceStatus: d.attendanceStatus,
      attendanceToken: d.attendanceToken,
    })),
    selectedDayId: selected?.id ?? null,
    items: regs.map((r) => {
      const mine = byParticipant.get(r.participantId) ?? [];
      const onSelected = selected ? mine.find((m) => m.dayId === selected.id) : undefined;
      const latest = [...mine].sort((a, b) => b.checkedInAt.getTime() - a.checkedInAt.getTime())[0];
      
      // Map registered day IDs to day numbers
      const registeredDayIds = new Set(r.registeredDays.map(rd => rd.dayId));
      const registeredDayNumbers = days
        .filter(d => registeredDayIds.has(d.id))
        .map(d => d.dayNumber);
      
      return {
        participantId: r.participantId,
        name: r.name,
        email: r.participant.email,
        organization: r.organization,
        daysAttended: mine.length,
        registeredDays: registeredDayNumbers,
        perDay: days.map((d) => {
          const rec = mine.find((m) => m.dayId === d.id);
          return { dayId: d.id, present: Boolean(rec), checkedInAt: rec?.checkedInAt ?? null };
        }),
        // For the chosen day, or "any day" when none is chosen.
        status: (selected ? Boolean(onSelected) : mine.length > 0) ? ("PRESENT" as const) : ("ABSENT" as const),
        checkedInAt: (selected ? onSelected?.checkedInAt : latest?.checkedInAt) ?? null,
      };
    }),
  };
}

/** Manual correction by staff, for one day. Only participants registered for the event can be marked present. */
export async function setAttendanceManually(
  actor: Actor,
  eventId: string,
  participantId: string,
  present: boolean,
  dayId?: string,
) {
  await assertEventAccess(actor, eventId);
  const { day } = await pickDay(eventId, dayId);
  
  // Verify participant is registered and GOING
  const registration = await db.registration.findUnique({
    where: { eventId_participantId: { eventId, participantId } },
    select: { id: true, status: true },
  });
  if (!registration || registration.status !== "GOING") {
    throw new AppError("NOT_REGISTERED", "Only guests who are Going can be marked present.");
  }
  
  // NEW: Verify participant is registered for this specific day
  const registeredForDay = await db.registrationDay.findUnique({
    where: { 
      registrationId_dayId: { 
        registrationId: registration.id, 
        dayId: day.id 
      } 
    },
  });
  if (!registeredForDay) {
    throw new AppError("NOT_REGISTERED", "This participant is not registered for this day.");
  }

  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Event" WHERE "id" = ${eventId} FOR UPDATE`;
    const event = await tx.event.findUniqueOrThrow({ where: { id: eventId }, select: { status: true } });
    if (event.status === "COMPLETED" || event.status === "CANCELLED") {
      throw new AppError("INVALID_TRANSITION", "Attendance can no longer be changed for a completed or cancelled event.");
    }
    const eligible = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT r."id" FROM "Registration" r
      WHERE r."eventId" = ${eventId} AND r."participantId" = ${participantId} AND r."status" = 'GOING'
        AND EXISTS (SELECT 1 FROM "registration_day" rd WHERE rd."registrationId" = r."id" AND rd."dayId" = ${day.id})
      FOR UPDATE OF r
    `);
    if (!eligible.length) throw new AppError("NOT_REGISTERED", "Only guests who are Going can be marked present.");
    const before = await tx.attendance.findUnique({ where: { dayId_participantId: { dayId: day.id, participantId } } });
    if (present && !before) {
      await tx.attendance.create({ data: { eventId, dayId: day.id, participantId, status: "PRESENT" } });
    } else if (!present && before) {
      await tx.attendance.delete({ where: { id: before.id } });
    } else {
      return; // no change
    }
    await writeAudit(
      {
        userId: actor.id,
        action: "ATTENDANCE_MANUALLY_UPDATED",
        entityType: "Attendance",
        entityId: `${day.id}:${participantId}`,
        metadata: {
          eventId,
          dayId: day.id,
          dayNumber: day.dayNumber,
          participantId,
          from: before ? "PRESENT" : "ABSENT",
          to: present ? "PRESENT" : "ABSENT",
        },
      },
      tx,
    );
  });
  await refreshReputationAfterAttendance(eventId, [participantId]);
}

/** Bulk manual attendance marking for multiple participants on one day. Maximum 500 participants per operation. */
export async function setBulkAttendance(
  actor: Actor,
  eventId: string,
  participantIds: string[],
  present: boolean,
  dayId?: string,
) {
  await assertEventAccess(actor, eventId);
  if (!Array.isArray(participantIds) || participantIds.length === 0) {
    throw new AppError("INVALID_INPUT", "At least one participant is required.");
  }
  if (participantIds.length > 500) {
    throw new AppError("INVALID_INPUT", "At most 500 participants are allowed per bulk operation.");
  }
  participantIds = [...new Set(participantIds)];

  const { day } = await pickDay(eventId, dayId);

  const result = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Event" WHERE "id" = ${eventId} FOR UPDATE`;
    const event = await tx.event.findUniqueOrThrow({ where: { id: eventId }, select: { status: true } });
    if (event.status === "COMPLETED" || event.status === "CANCELLED") {
      throw new AppError("INVALID_TRANSITION", "Attendance can no longer be changed for a completed or cancelled event.");
    }
    await tx.$queryRaw(Prisma.sql`
      SELECT r."id" FROM "Registration" r
      JOIN "registration_day" rd ON rd."registrationId" = r."id" AND rd."dayId" = ${day.id}
      WHERE r."eventId" = ${eventId} AND r."participantId" IN (${Prisma.join(participantIds)}) AND r."status" = 'GOING'
      FOR UPDATE OF r
    `);
    // NEW: Verify all participants are registered for this specific day
    const registeredForDay = await tx.registrationDay.findMany({
      where: {
        dayId: day.id,
        registration: {
          eventId,
          participantId: { in: participantIds },
          status: "GOING",
        },
      },
      select: { registration: { select: { participantId: true } } },
    });
    
    const validIds = new Set(registeredForDay.map(rd => rd.registration.participantId));
    const notRegistered = participantIds.filter(id => !validIds.has(id));
    
    if (notRegistered.length > 0) {
      throw new AppError(
        "NOT_REGISTERED", 
        `${notRegistered.length} participant(s) are not registered for this day.`
      );
    }

    // Get current attendance records for these participants on this day
    const existing = await tx.attendance.findMany({
      where: { dayId: day.id, participantId: { in: participantIds } },
      select: { id: true, participantId: true },
    });
    const existingSet = new Set(existing.map((e) => e.participantId));

    let affected = 0;

    if (present) {
      // Mark as present: create records for those not already present
      const toCreate = participantIds.filter((id) => !existingSet.has(id));
      if (toCreate.length > 0) {
        await tx.attendance.createMany({
          data: toCreate.map((participantId) => ({
            eventId,
            dayId: day.id,
            participantId,
            status: "PRESENT" as const,
          })),
        });
        affected = toCreate.length;
      }
    } else {
      // Mark as absent: delete existing records
      const toDelete = existing.filter((e) => existingSet.has(e.participantId));
      if (toDelete.length > 0) {
        await tx.attendance.deleteMany({
          where: { id: { in: toDelete.map((e) => e.id) } },
        });
        affected = toDelete.length;
      }
    }

    // Write audit log for bulk operation
    await writeAudit(
      {
        userId: actor.id,
        action: "ATTENDANCE_MANUALLY_UPDATED",
        entityType: "Attendance",
        entityId: `${day.id}:bulk`,
        metadata: {
          eventId,
          dayId: day.id,
          dayNumber: day.dayNumber,
          participantIds,
          participantCount: participantIds.length,
          affectedCount: affected,
          to: present ? "PRESENT" : "ABSENT",
          bulkOperation: true,
        },
      },
      tx,
    );

    return { affected, total: participantIds.length };
  });
  await refreshReputationAfterAttendance(eventId, participantIds);
  return result;
}

export interface OfflineAttendanceMutationInput {
  clientMutationId: string;
  dayId: string;
  participantId: string;
  present: boolean;
  recordedAt: string | Date;
}

export type OfflineMutationOutcome =
  | "applied"
  | "already_present"
  | "skipped"
  | "rejected";

export interface OfflineMutationResult {
  clientMutationId: string;
  outcome: OfflineMutationOutcome;
  dayId: string;
  participantId: string;
  present: boolean;
  recordedAt: string;
  checkedInAt: string | null;
  reason?: string;
}

const MUTATION_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

/** Authorized, non-sensitive-enough data snapshot for an organizer's offline check-in client. */
export async function getOfflineSyncRoster(actor: Actor, eventId: string) {
  await assertEventAccess(actor, eventId);
  const event = await db.event.findUnique({
    where: { id: eventId },
    include: {
      createdBy: { select: OWNER_STATE_SELECT },
      days: { orderBy: { dayNumber: "asc" } },
      ticketTypes: { orderBy: { position: "asc" }, select: { id: true, name: true, description: true, capacity: true } },
      registrations: {
        where: { status: "GOING" },
        orderBy: [{ name: "asc" }, { id: "asc" }],
        // Only the email comes from the shared participant row; the details are this event's own (F-01).
        include: {
          participant: { select: { id: true, email: true } },
          ticketType: { select: { id: true, name: true } },
          registeredDays: { select: { dayId: true, day: { select: { dayNumber: true } } } },
        },
      },
      attendances: {
        where: { status: "PRESENT" },
        select: { participantId: true, dayId: true, checkedInAt: true },
      },
    },
  });
  if (!event) throw new AppError("NOT_FOUND", "Event not found.");
  if (isOwnerInactive(event.createdBy)) throw new AppError("FORBIDDEN", "This organizer account is suspended.");

  // Same shape the Android client expects, built from this event's registration.
  const guestOf = (r: (typeof event.registrations)[number]) => ({
    id: r.participant.id,
    name: r.name,
    email: r.participant.email,
    phone: r.phone,
    organization: r.organization,
    role: r.role,
  });

  return {
    event: {
      id: event.id,
      name: event.name,
      slug: event.slug,
      description: event.description,
      date: event.date,
      startTime: event.startTime,
      endTime: event.endTime,
      location: event.location,
      status: event.status,
      attendanceStatus: event.attendanceStatus,
      checkInMode: event.checkInMode,
    },
    scheduleDays: event.days.map((day) => ({
      id: day.id,
      dayNumber: day.dayNumber,
      label: day.label,
      date: day.date,
      startTime: day.startTime,
      endTime: day.endTime,
      attendanceStatus: day.attendanceStatus,
    })),
    ticketTypes: event.ticketTypes,
    confirmedGoingGuests: event.registrations.map((registration) => ({
      participantId: registration.participantId,
      registrationId: registration.registrationId,
      registrationStatus: registration.status,
      participant: guestOf(registration),
      ticket: registration.ticketType,
      registeredDays: registration.registeredDays.map((registeredDay) => ({
        dayId: registeredDay.dayId,
        dayNumber: registeredDay.day.dayNumber,
      })),
    })),
    registrations: event.registrations.map((registration) => ({
      id: registration.id,
      registrationId: registration.registrationId,
      participantId: registration.participantId,
      ticketTypeId: registration.ticketTypeId,
      status: registration.status,
      participant: guestOf(registration),
      ticket: registration.ticketType,
      registeredDays: registration.registeredDays.map((registeredDay) => ({
        dayId: registeredDay.dayId,
        dayNumber: registeredDay.day.dayNumber,
      })),
    })),
    attendanceRecords: event.attendances.map((record) => ({
      participantId: record.participantId,
      dayId: record.dayId,
      present: true,
      checkedInAt: record.checkedInAt,
    })),
    serverTime: new Date(),
  };
}

function parseRecordedTimestamp(value: string | Date): Date | null {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  // The client clock may drift slightly; timestamps more than five minutes ahead are rejected.
  if (date.getTime() > Date.now() + 5 * 60 * 1000) return null;
  return date;
}

/**
 * Applies at most 200 organizer offline attendance mutations in one database transaction.
 * The event-scoped client mutation ID is durable, so a retried mutation returns the original outcome
 * and never changes the original checked-in timestamp.
 */
export async function batchOfflineAttendance(
  actor: Actor,
  eventId: string,
  mutations: OfflineAttendanceMutationInput[],
) {
  await assertEventAccess(actor, eventId);
  if (!Array.isArray(mutations) || mutations.length === 0) {
    throw new AppError("INVALID_INPUT", "At least one attendance mutation is required.");
  }
  if (mutations.length > 200) {
    throw new AppError("INVALID_INPUT", "At most 200 attendance mutations are allowed per request.");
  }

  const result = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Event" WHERE "id" = ${eventId} FOR UPDATE`;
    const event = await tx.event.findUnique({
      where: { id: eventId },
      select: { id: true, status: true, createdBy: { select: OWNER_STATE_SELECT } },
    });
    if (!event) throw new AppError("NOT_FOUND", "Event not found.");
    if (isOwnerInactive(event.createdBy)) throw new AppError("FORBIDDEN", "This organizer account is suspended.");
    if (event.status === "COMPLETED" || event.status === "CANCELLED" || event.status === "DRAFT") {
      throw new AppError("ATTENDANCE_CLOSED", "Attendance can no longer be changed for this event.");
    }

    const results: OfflineMutationResult[] = [];
    for (const raw of mutations) {
      const mutationId =
        typeof raw?.clientMutationId === "string" ? raw.clientMutationId.trim() : "";
      const dayId = typeof raw?.dayId === "string" ? raw.dayId.trim() : "";
      const participantId =
        typeof raw?.participantId === "string" ? raw.participantId.trim() : "";
      const present = typeof raw?.present === "boolean" ? raw.present : null;
      const recordedAt = parseRecordedTimestamp(raw?.recordedAt as string | Date);
      const base = {
        clientMutationId: mutationId,
        dayId,
        participantId,
        present: present ?? false,
        recordedAt: recordedAt ? recordedAt.toISOString() : "",
        checkedInAt: null,
      };

      if (
        !MUTATION_ID_PATTERN.test(mutationId) ||
        !ID_PATTERN.test(dayId) ||
        !ID_PATTERN.test(participantId) ||
        present === null ||
        !recordedAt
      ) {
        results.push({ ...base, outcome: "rejected", reason: "Malformed mutation." });
        continue;
      }

      const existing = await tx.offlineAttendanceMutation.findUnique({
        where: { eventId_clientMutationId: { eventId, clientMutationId: mutationId } },
      });
      if (existing) {
        const samePayload =
          existing.dayId === dayId &&
          existing.participantId === participantId &&
          existing.present === present &&
          existing.recordedAt.getTime() === recordedAt.getTime();
        const retryOutcome: OfflineMutationOutcome =
          existing.present
            ? "already_present"
            : existing.outcome === "applied"
              ? "skipped"
              : existing.outcome as OfflineMutationOutcome;
        results.push({
          ...base,
          outcome: samePayload ? retryOutcome : "rejected",
          checkedInAt: existing.originalCheckedInAt?.toISOString() ?? null,
          reason: samePayload ? undefined : "Mutation ID was already used with different data.",
        });
        continue;
      }

      const day = await tx.eventDay.findFirst({ where: { id: dayId, eventId }, select: { id: true, dayNumber: true } });
      if (!day) {
        results.push({ ...base, outcome: "rejected", reason: "Day does not belong to this event." });
        continue;
      }
      const eligible = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        SELECT r."id" FROM "Registration" r
        JOIN "registration_day" rd ON rd."registrationId" = r."id" AND rd."dayId" = ${dayId}
        WHERE r."eventId" = ${eventId} AND r."participantId" = ${participantId} AND r."status" = 'GOING'
        FOR UPDATE OF r
      `);
      const registration = eligible.length ? await tx.registration.findUnique({
        where: { eventId_participantId: { eventId, participantId } },
        select: {
          status: true,
          registeredDays: { where: { dayId }, select: { dayId: true } },
        },
      }) : null;
      if (!registration || registration.status !== "GOING" || registration.registeredDays.length === 0) {
        results.push({ ...base, outcome: "rejected", reason: "Participant is not confirmed for this event day." });
        continue;
      }

      const before = await tx.attendance.findUnique({
        where: { dayId_participantId: { dayId, participantId } },
      });
      let outcome: OfflineMutationOutcome;
      let originalCheckedInAt: Date | null = before?.checkedInAt ?? null;

      if (present) {
        if (before) {
          outcome = "already_present";
        } else {
          const created = await tx.attendance.create({
            data: {
              eventId,
              dayId,
              participantId,
              status: "PRESENT",
              checkedInAt: recordedAt,
            },
          });
          originalCheckedInAt = created.checkedInAt;
          outcome = "applied";
          await writeAudit(
            {
              userId: actor.id,
              action: "ATTENDANCE_MANUALLY_UPDATED",
              entityType: "Attendance",
              entityId: `${dayId}:${participantId}`,
              metadata: {
                eventId,
                dayId,
                dayNumber: day.dayNumber,
                participantId,
                from: "ABSENT",
                to: "PRESENT",
                offlineSync: true,
                clientMutationId: mutationId,
                recordedAt: recordedAt.toISOString(),
                source: "android-offline-sync",
              },
            },
            tx,
          );
        }
      } else if (before) {
        await tx.attendance.delete({ where: { id: before.id } });
        outcome = "applied";
        originalCheckedInAt = null;
        await writeAudit(
          {
            userId: actor.id,
            action: "ATTENDANCE_MANUALLY_UPDATED",
            entityType: "Attendance",
            entityId: `${dayId}:${participantId}`,
            metadata: {
              eventId,
              dayId,
              dayNumber: day.dayNumber,
              participantId,
              from: "PRESENT",
              to: "ABSENT",
              offlineSync: true,
              clientMutationId: mutationId,
              recordedAt: recordedAt.toISOString(),
              source: "android-offline-sync",
            },
          },
          tx,
        );
      } else {
        outcome = "skipped";
      }

      await tx.offlineAttendanceMutation.create({
        data: {
          eventId,
          dayId,
          participantId,
          clientMutationId: mutationId,
          present,
          recordedAt,
          originalCheckedInAt,
          outcome,
        },
      });
      results.push({
        ...base,
        outcome,
        checkedInAt: originalCheckedInAt?.toISOString() ?? null,
      });
    }
    return { results, serverTime: new Date() };
  });
  const changedParticipantIds = result.results
    .filter((item) => item.outcome === "applied")
    .map((item) => item.participantId);
  await refreshReputationAfterAttendance(eventId, changedParticipantIds);
  return result;
}
