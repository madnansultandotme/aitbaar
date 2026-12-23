import { db } from "@/lib/db/client";
import { completionOffered, completionProgress } from "@/lib/certificates/completion";
import { Prisma } from "@/generated/prisma/client";

/** `_count` filter: only GOING guests count as registered. */
export const GOING_ONLY = { where: { status: "GOING" as const } };

export interface DayStats {
  dayId: string;
  dayNumber: number;
  /** People checked in on this day. */
  present: number;
}

export interface EventStats {
  /** GOING guests. */
  registered: number;
  /** Form registrations waiting for the organizer. */
  pending: number;
  waitlist: number;
  totalDays: number;
  /** People who attended at least one day. */
  present: number;
  absent: number;
  attendanceRate: number;
  /** People who attended every day. */
  attendedAllDays: number;
  /** Individual check-ins across all days (one person on three days is three check-ins). */
  checkIns: number;
  perDay: DayStats[];
  /** People who can generate at least one day certificate right now. */
  eligible: number;
  /** People who can generate the completion certificate right now. */
  completionEligible: number;
  /** All certificates issued, and the split by kind. */
  certificates: number;
  dayCertificates: number;
  completionCertificates: number;
}

export async function getEventStats(eventId: string): Promise<EventStats> {
  const [event, days, registered, byParticipant, byDay, byType, byStatus] = await Promise.all([
    db.event.findUnique({
      where: { id: eventId },
      select: {
        status: true,
        certificateEnabled: true,
        certificateTemplateId: true,
        completionEnabled: true,
        completionTemplateId: true,
        completionMinDays: true,
      },
    }),
    db.eventDay.findMany({ where: { eventId }, orderBy: { dayNumber: "asc" }, select: { id: true, dayNumber: true } }),
    db.registration.count({ where: { eventId, status: "GOING" } }),
    db.attendance.groupBy({ by: ["participantId"], where: { eventId, status: "PRESENT" }, _count: { _all: true } }),
    db.attendance.groupBy({ by: ["dayId"], where: { eventId, status: "PRESENT" }, _count: { _all: true } }),
    db.certificate.groupBy({ by: ["certificateType"], where: { eventId }, _count: { _all: true } }),
    db.registration.groupBy({
      by: ["status"],
      where: { eventId, status: { in: ["PENDING", "WAITLIST"] } },
      _count: { _all: true },
    }),
  ]);
  const statusCount = (s: string) => byStatus.find((b) => b.status === s)?._count._all ?? 0;

  const totalDays = days.length;
  const present = byParticipant.length;
  const checkIns = byParticipant.reduce((sum, p) => sum + p._count._all, 0);
  const attendedAllDays = byParticipant.filter((p) => p._count._all >= totalDays).length;

  const dayCertificatesReady = Boolean(event?.certificateEnabled && event.certificateTemplateId);
  const completionReady = Boolean(
    event?.completionEnabled && event.completionTemplateId && completionOffered(totalDays),
  );
  const completionEligible = completionReady
    ? byParticipant.filter(
        (p) =>
          completionProgress({
            attended: p._count._all,
            totalDays,
            minDays: event?.completionMinDays,
            eventCompleted: event?.status === "COMPLETED",
          }).available,
      ).length
    : 0;

  const count = (type: string) => byType.find((t) => t.certificateType === type)?._count._all ?? 0;
  const dayCertificates = count("PARTICIPATION");
  const completionCertificates = count("COMPLETION");
  const perDay = days.map((d) => ({
    dayId: d.id,
    dayNumber: d.dayNumber,
    present: byDay.find((b) => b.dayId === d.id)?._count._all ?? 0,
  }));

  return {
    registered,
    pending: statusCount("PENDING"),
    waitlist: statusCount("WAITLIST"),
    totalDays,
    present,
    absent: Math.max(0, registered - present),
    attendanceRate: registered === 0 ? 0 : Math.round((present / registered) * 1000) / 10,
    attendedAllDays,
    checkIns,
    perDay,
    eligible: dayCertificatesReady ? present : 0,
    completionEligible,
    certificates: byType.reduce((sum, t) => sum + t._count._all, 0),
    dayCertificates,
    completionCertificates,
  };
}

/**
 * Number of different people who attended each event. For a multi-day event this counts a person once,
 * not once per day, so list pages and dashboards show people instead of check-ins.
 */
export async function presentCountsByEvent(eventIds: string[]): Promise<Map<string, number>> {
  if (eventIds.length === 0) return new Map();
  const rows = await db.$queryRaw<{ eventId: string; present: bigint }[]>`
    SELECT "eventId", COUNT(DISTINCT "participantId") AS present
    FROM "Attendance"
    WHERE "eventId" IN (${Prisma.join(eventIds)}) AND "status" = 'PRESENT'
    GROUP BY "eventId"`;
  return new Map(rows.map((r) => [r.eventId, Number(r.present)]));
}

/** Total people-at-events across all events (a person at two events counts twice), optionally for one organizer. */
export async function countPresentPeople(createdById?: string): Promise<number> {
  const rows = createdById
    ? await db.$queryRaw<{ n: bigint }[]>`
        SELECT COUNT(*) AS n FROM (
          SELECT DISTINCT a."eventId", a."participantId" FROM "Attendance" a
          JOIN "Event" e ON e."id" = a."eventId"
          WHERE a."status" = 'PRESENT' AND e."createdById" = ${createdById}
        ) x`
    : await db.$queryRaw<{ n: bigint }[]>`
        SELECT COUNT(*) AS n FROM (
          SELECT DISTINCT "eventId", "participantId" FROM "Attendance" WHERE "status" = 'PRESENT'
        ) x`;
  return Number(rows[0]?.n ?? 0);
}

/** Adds a distinct-people `present` count to each event. */
export async function withPresentCounts<T extends { id: string }>(events: T[]): Promise<(T & { present: number })[]> {
  const counts = await presentCountsByEvent(events.map((e) => e.id));
  return events.map((e) => ({ ...e, present: counts.get(e.id) ?? 0 }));
}

export async function findEvents(where: Prisma.EventWhereInput, skip: number, take: number) {
  const [total, found] = await Promise.all([
    db.event.count({ where }),
    db.event.findMany({
      where,
      orderBy: { date: "desc" },
      skip,
      take,
      include: { _count: { select: { registrations: GOING_ONLY, attendances: true, certificates: true, days: true } } },
    }),
  ]);
  return { total, events: await withPresentCounts(found) };
}
