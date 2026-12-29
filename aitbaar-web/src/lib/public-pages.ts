import type { AttendanceState, EventStatus } from "@/generated/prisma/client";

/** Events in these states are visible on public pages. Drafts are never public. */
export const PUBLIC_EVENT_STATUSES: EventStatus[] = [
  "PUBLISHED",
  "ONGOING",
  "ATTENDANCE_OPEN",
  "ATTENDANCE_CLOSED",
  "COMPLETED",
  "CANCELLED",
];

export type PublicEventPhase = "CHECKIN_OPEN" | "TODAY" | "UPCOMING" | "COMPLETED" | "PAST" | "CANCELLED";

export const PUBLIC_PHASE_LABEL: Record<PublicEventPhase, string> = {
  CHECKIN_OPEN: "Check-in open",
  TODAY: "Today",
  UPCOMING: "Upcoming",
  COMPLETED: "Completed",
  PAST: "Past",
  CANCELLED: "Cancelled",
};

const dayStartUtc = (d: Date) => Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());

/**
 * A visitor-friendly state for an event, derived from its schedule and workflow status.
 * A one-day event has startDate = endDate. During a multi-day event the phase is TODAY from the first
 * day to the last, including days between sessions.
 */
export function publicEventPhase(
  event: { startDate: Date; endDate: Date; status: EventStatus; attendanceStatus: AttendanceState },
  now: Date = new Date(),
): PublicEventPhase {
  if (event.status === "CANCELLED") return "CANCELLED";
  if (event.attendanceStatus === "OPEN") return "CHECKIN_OPEN";
  if (event.status === "COMPLETED") return "COMPLETED";
  const today = dayStartUtc(now);
  if (dayStartUtc(event.startDate) > today) return "UPCOMING";
  if (dayStartUtc(event.endDate) >= today) return "TODAY";
  return "PAST";
}
