import type { EventStatus } from "@/generated/prisma/client";
import type { TicketAvailability } from "./tickets";

export type RegistrationState = "OPEN" | "WAITLIST" | "FULL" | "CLOSED";
export type ClosedReason = "DISABLED" | "NOT_PUBLIC" | "EVENT_COMPLETED" | "EVENT_CANCELLED" | "EVENT_ENDED" | "NOT_YET_ON_SALE" | "SALES_ENDED";
export type GuestStatus = "GOING" | "PENDING" | "WAITLIST" | "NOT_GOING";

/** Statuses that hold a place on the guest list (and can sign in to the certificate portal). */
export const ACTIVE_STATUSES: GuestStatus[] = ["GOING", "PENDING", "WAITLIST"];

const dayStartUtc = (d: Date) => Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());

/**
 * Whether the public form takes registrations, following Luma:
 * - The event-wide waitlist only starts when the event is full, or when no visible ticket is on sale and
 *   at least one is sold out. A sold-out ticket while another is on sale is just "Sold out".
 * - Unlike Luma, registration closes after the event's last day (attendance and certificates need it).
 *
 * `tickets` are the availabilities of the event's tickets (hidden ones may be included; they are ignored).
 */
export function registrationState(input: {
  enabled: boolean;
  eventStatus: EventStatus;
  lastDay: Date;
  capacity: number | null;
  going: number;
  waitlistEnabled: boolean;
  tickets: TicketAvailability[];
  now: Date;
}): { state: RegistrationState; reason: ClosedReason | null } {
  if (!input.enabled) return { state: "CLOSED", reason: "DISABLED" };
  if (input.eventStatus === "DRAFT") return { state: "CLOSED", reason: "NOT_PUBLIC" };
  if (input.eventStatus === "CANCELLED") return { state: "CLOSED", reason: "EVENT_CANCELLED" };
  if (input.eventStatus === "COMPLETED") return { state: "CLOSED", reason: "EVENT_COMPLETED" };
  if (dayStartUtc(input.lastDay) < dayStartUtc(input.now)) return { state: "CLOSED", reason: "EVENT_ENDED" };

  const visible = input.tickets.filter((t) => t !== "HIDDEN");
  const onSale = visible.some((t) => t === "ON_SALE");
  const soldOut = visible.some((t) => t === "SOLD_OUT");
  if (!onSale && !soldOut) {
    return { state: "CLOSED", reason: visible.some((t) => t === "NOT_YET") ? "NOT_YET_ON_SALE" : "SALES_ENDED" };
  }

  const eventFull = input.capacity !== null && input.going >= input.capacity;
  if (eventFull || !onSale) return { state: input.waitlistEnabled ? "WAITLIST" : "FULL", reason: null };
  return { state: "OPEN", reason: null };
}

export type NewRegistrationOutcome =
  | { ok: true; status: "GOING" | "PENDING" | "WAITLIST" }
  | { ok: false; reason: "CLOSED" | "FULL" | "SOLD_OUT" | "TICKET_UNAVAILABLE" };

/** The status a new form registration gets on the chosen ticket. */
export function statusForNewRegistration(input: {
  state: RegistrationState;
  ticket: TicketAvailability;
  requireApproval: boolean;
}): NewRegistrationOutcome {
  if (input.state === "CLOSED") return { ok: false, reason: "CLOSED" };
  if (input.ticket !== "ON_SALE" && input.ticket !== "SOLD_OUT") return { ok: false, reason: "TICKET_UNAVAILABLE" };
  if (input.state === "WAITLIST") return { ok: true, status: "WAITLIST" };
  if (input.state === "FULL") return { ok: false, reason: "FULL" };
  if (input.ticket === "SOLD_OUT") return { ok: false, reason: "SOLD_OUT" };
  return { ok: true, status: input.requireApproval ? "PENDING" : "GOING" };
}

export type StatusChangeBlock = "EVENT_FULL" | "TICKET_FULL" | "HAS_CERTIFICATES" | "HAS_ATTENDANCE" | "NO_CHANGE";

/** Organizer status changes. Nobody is moved to GOING past either capacity. */
export function canChangeStatus(input: {
  from: GuestStatus;
  to: GuestStatus;
  eventGoing: number;
  eventCapacity: number | null;
  ticketGoing: number;
  ticketCapacity: number | null;
  hasCertificates: boolean;
  hasAttendance: boolean;
}): { ok: true } | { ok: false; reason: StatusChangeBlock } {
  if (input.from === input.to) return { ok: false, reason: "NO_CHANGE" };
  if (input.from === "GOING" && input.hasCertificates) return { ok: false, reason: "HAS_CERTIFICATES" };
  if (input.from === "GOING" && input.hasAttendance) return { ok: false, reason: "HAS_ATTENDANCE" };
  if (input.to === "GOING") {
    if (input.eventCapacity !== null && input.eventGoing >= input.eventCapacity) return { ok: false, reason: "EVENT_FULL" };
    if (input.ticketCapacity !== null && input.ticketGoing >= input.ticketCapacity) return { ok: false, reason: "TICKET_FULL" };
  }
  return { ok: true };
}

/** A guest cancelling their own registration from the certificate portal. */
export function canGuestCancel(input: { allowGuestCancel: boolean; status: GuestStatus; checkedIn: boolean }): boolean {
  return input.allowGuestCancel && ACTIVE_STATUSES.includes(input.status) && !input.checkedIn;
}

export const STATUS_LABEL: Record<GuestStatus, string> = {
  GOING: "Going",
  PENDING: "Pending",
  WAITLIST: "Waitlist",
  NOT_GOING: "Not going",
};

/** Badge tone per guest status. Lives here (not in a "use client" file) so server components can use it. */
export const STATUS_TONE = { GOING: "ok", PENDING: "warn", WAITLIST: "brand", NOT_GOING: "neutral" } as const;

/** Guest status label, with the reason for "Not going". Safe to call from server and client components. */
export function statusText(status: GuestStatus, reason: "DECLINED" | "CANCELLED" | null) {
  if (status !== "NOT_GOING") return STATUS_LABEL[status];
  return reason === "CANCELLED" ? "Not going · Cancelled" : reason === "DECLINED" ? "Not going · Declined" : "Not going";
}
