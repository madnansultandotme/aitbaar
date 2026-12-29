import { AppError } from "@/lib/errors";
import type { EventStatus } from "@/generated/prisma/client";

/** Controlled event workflow. Anything not listed here is rejected. */
export const EVENT_TRANSITIONS: Record<EventStatus, readonly EventStatus[]> = {
  DRAFT: ["PUBLISHED"],
  PUBLISHED: ["DRAFT", "ONGOING", "ATTENDANCE_OPEN", "CANCELLED"],
  ONGOING: ["ATTENDANCE_OPEN", "COMPLETED", "CANCELLED"],
  ATTENDANCE_OPEN: ["ATTENDANCE_CLOSED", "CANCELLED"],
  ATTENDANCE_CLOSED: ["ATTENDANCE_OPEN", "COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};

export function canTransition(from: EventStatus, to: EventStatus): boolean {
  return EVENT_TRANSITIONS[from].includes(to);
}

export function assertTransition(from: EventStatus, to: EventStatus): void {
  if (!canTransition(from, to)) {
    throw new AppError("INVALID_TRANSITION", `An event cannot move from ${from} to ${to}.`);
  }
}

export const EVENT_STATUS_LABEL: Record<EventStatus, string> = {
  DRAFT: "Draft",
  PUBLISHED: "Published",
  ONGOING: "Ongoing",
  ATTENDANCE_OPEN: "Attendance open",
  ATTENDANCE_CLOSED: "Attendance closed",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};
