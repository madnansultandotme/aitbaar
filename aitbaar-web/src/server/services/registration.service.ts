import { db, type Tx } from "@/lib/db/client";
import { AppError } from "@/lib/errors";
import { assertEventAccess, type Actor } from "@/lib/auth/access";
import { consumeRateLimit, enforceRateLimit, RATE_LIMITS } from "@/lib/security/rate-limit";
import { generateToken, secretPepper, sha256 } from "@/lib/security/tokens";
import { sendEmail } from "@/lib/email";
import { getAppUrl } from "@/lib/qr";
import { runTask, type Defer } from "@/lib/defer";
import { PUBLIC_EVENT_STATUSES } from "@/lib/public-pages";
import { isOwnerInactive, OWNER_STATE_SELECT } from "@/lib/auth/account-state";
import { ticketAvailability, type TicketAvailability } from "@/lib/registration/tickets";
import { parseFieldSettings, type FieldSettings } from "@/lib/registration/settings";
import { readQuestion, type Question } from "@/lib/registration/questions";
import { parseRegistrationInput, type RawRegistration } from "@/lib/registration/answers";
import {
  canChangeStatus,
  canGuestCancel,
  registrationState,
  statusForNewRegistration,
  type ClosedReason,
  type GuestStatus,
  type RegistrationState,
} from "@/lib/registration/state";
import { writeAudit } from "./audit.service";
import { Prisma, type NotGoingReason } from "@/generated/prisma/client";

// ───────── Capacity, computed inside the event lock ─────────

/**
 * Serialises every change that can take or free a seat on this event. Two guests can never take the
 * same last seat, and an approval can never push the event past capacity.
 */
async function lockEvent(tx: Tx, eventId: string) {
  await tx.$queryRaw`SELECT "id" FROM "Event" WHERE "id" = ${eventId} FOR UPDATE`;
}

interface TicketRow {
  id: string;
  name: string;
  description: string | null;
  position: number;
  capacity: number | null;
  salesStartAt: Date | null;
  salesEndAt: Date | null;
  requireApproval: boolean;
  hiddenAt: Date | null;
}

async function capacityContext(client: Tx | typeof db, eventId: string, now: Date) {
  const [event, tickets, goingByTicket] = await Promise.all([
    client.event.findUnique({
      where: { id: eventId },
      select: {
        id: true,
        status: true,
        date: true,
        registrationEnabled: true,
        registrationCapacity: true,
        waitlistEnabled: true,
        allowGuestCancel: true,
        registrationFields: true,
        createdBy: { select: OWNER_STATE_SELECT },
        days: { orderBy: { dayNumber: "asc" }, select: { id: true, date: true } },
      },
    }),
    client.ticketType.findMany({ where: { eventId }, orderBy: [{ position: "asc" }, { createdAt: "asc" }] }),
    client.registration.groupBy({ by: ["ticketTypeId"], where: { eventId, status: "GOING" }, _count: { _all: true } }),
  ]);
  if (!event) throw new AppError("NOT_FOUND", "Event not found.");
  const goingOn = (ticketId: string) => goingByTicket.find((g) => g.ticketTypeId === ticketId)?._count._all ?? 0;
  const eventGoing = goingByTicket.reduce((s, g) => s + g._count._all, 0);
  const availability = new Map<string, TicketAvailability>(
    tickets.map((t) => [t.id, ticketAvailability({ ticket: t, goingOnTicket: goingOn(t.id), now })]),
  );
  // A suspended or deleted organizer's registration is switched off, like their check-in.
  const enabled = event.registrationEnabled && !isOwnerInactive(event.createdBy);
  const { state, reason } = registrationState({
    enabled,
    eventStatus: event.status,
    lastDay: event.days.at(-1)?.date ?? event.date,
    capacity: event.registrationCapacity,
    going: eventGoing,
    waitlistEnabled: event.waitlistEnabled,
    tickets: tickets.map((t) => availability.get(t.id)!),
    now,
  });
  return { event, tickets: tickets as TicketRow[], goingOn, eventGoing, availability, state, reason };
}

// ───────── Public form ─────────

export interface PublicTicket {
  id: string;
  name: string;
  description: string | null;
  availability: Exclude<TicketAvailability, "HIDDEN">;
  salesStartAt: Date | null;
  salesEndAt: Date | null;
  requireApproval: boolean;
}

export interface PublicRegistration {
  state: RegistrationState;
  reason: ClosedReason | null;
  /** Ticket names are only shown when guests have more than one to choose from. */
  showTicketNames: boolean;
  tickets: PublicTicket[];
  questions: Question[];
  fields: FieldSettings;
}

/**
 * What the public event page needs to render the registration card and form. Explicit fields only:
 * no counts, no remaining seats, no capacities and nothing about other guests.
 */
export async function getPublicRegistration(eventId: string, now: Date = new Date()): Promise<PublicRegistration> {
  const [ctx, questions] = await Promise.all([
    capacityContext(db, eventId, now),
    db.registrationQuestion.findMany({ where: { eventId }, orderBy: [{ position: "asc" }, { createdAt: "asc" }] }),
  ]);
  const visible = ctx.tickets.filter((t) => !t.hiddenAt);
  return {
    state: ctx.state,
    reason: ctx.reason,
    showTicketNames: visible.length > 1,
    tickets: visible.map((t) => ({
      id: t.id,
      name: t.name,
      description: t.description,
      availability: ctx.availability.get(t.id) as PublicTicket["availability"],
      salesStartAt: t.salesStartAt,
      salesEndAt: t.salesEndAt,
      requireApproval: t.requireApproval,
    })),
    questions: questions.map(readQuestion),
    fields: parseFieldSettings(ctx.event.registrationFields),
  };
}

export interface SubmitInput extends RawRegistration {
  ticketTypeId?: unknown;
  /** Hidden field that people never see. Bots that fill every input fill it too. */
  honeypot?: unknown;
}

export type SubmitResult =
  | { submitted: true; status: "GOING" | "PENDING" | "WAITLIST"; registrationId: string; ticketName: string | null }
  | { submitted: true; status: "IGNORED"; registrationId: null; ticketName: null };

/** What the public form answers. Identical for new, already registered and declined addresses. */
export interface RequestResult {
  submitted: true;
  status: "CONFIRMATION_SENT";
}

const OUTCOME_ERROR = {
  CLOSED: () => new AppError("REGISTRATION_CLOSED", "Registration for this event is closed."),
  FULL: () => new AppError("REGISTRATION_FULL", "This event is full."),
  SOLD_OUT: () => new AppError("REGISTRATION_FULL", "This ticket is sold out. Choose another ticket."),
  TICKET_UNAVAILABLE: () => new AppError("REGISTRATION_CLOSED", "This ticket is not available right now."),
};

/**
 * A guest registers from the public event page. No account or sign-in, as in Luma.
 * Existing participants keep their stored name and details; only the registration is added.
 */
/** The public event and its parsed form input. Throws the same errors the form shows. */
async function parsePublicSubmission(eventSlug: string, raw: SubmitInput) {
  if (!/^[a-z0-9-]{1,80}$/.test(eventSlug)) throw new AppError("NOT_FOUND", "Event not found.");
  const found = await db.event.findUnique({ where: { slug: eventSlug }, select: { id: true, status: true, publicPageEnabled: true, registrationFields: true } });
  if (!found || !found.publicPageEnabled || !PUBLIC_EVENT_STATUSES.includes(found.status)) {
    throw new AppError("NOT_FOUND", "Event not found.");
  }
  const questions = (await db.registrationQuestion.findMany({ where: { eventId: found.id }, orderBy: [{ position: "asc" }, { createdAt: "asc" }] })).map(readQuestion);
  const parsed = parseRegistrationInput(raw, questions, parseFieldSettings(found.registrationFields));
  if (!parsed.ok) throw new AppError("INVALID_INPUT", parsed.error);
  return { eventId: found.id, input: parsed.value };
}

/**
 * Registers a guest immediately (no email confirmation). Used once the guest has confirmed their address
 * (`confirmRegistration`) and by tests and scripts. The public form goes through `requestRegistration`.
 */
export async function submitRegistration(eventSlug: string, raw: SubmitInput, ctx: { ip: string }, now: Date = new Date()): Promise<SubmitResult> {
  await enforceRateLimit(RATE_LIMITS.registration, ctx.ip);
  if (typeof raw.honeypot === "string" && raw.honeypot.trim() !== "") {
    return { submitted: true, status: "IGNORED", registrationId: null, ticketName: null };
  }
  return createRegistration(eventSlug, raw, now);
}

async function createRegistration(eventSlug: string, raw: SubmitInput, now: Date): Promise<SubmitResult> {
  const { eventId, input } = await parsePublicSubmission(eventSlug, raw);

  return db.$transaction(async (tx) => {
    await lockEvent(tx, eventId);
    const c = await capacityContext(tx, eventId, now);
    if (c.state === "CLOSED") throw OUTCOME_ERROR.CLOSED();

    const visible = c.tickets.filter((t) => !t.hiddenAt);
    const chosenId = typeof raw.ticketTypeId === "string" && raw.ticketTypeId ? raw.ticketTypeId : visible.length === 1 ? visible[0].id : "";
    const ticket = c.tickets.find((t) => t.id === chosenId);
    if (!ticket) throw new AppError("INVALID_INPUT", "Choose a ticket.");

    const existingParticipant = await tx.participant.findUnique({ where: { email: input.email }, select: { id: true } });
    const existing = existingParticipant
      ? await tx.registration.findUnique({ where: { eventId_participantId: { eventId, participantId: existingParticipant.id } } })
      : null;
    if (existing && existing.status !== "NOT_GOING") {
      throw new AppError("ALREADY_REGISTERED", "You have already registered for this event.");
    }
    if (existing?.notGoingReason === "DECLINED") {
      throw new AppError("FORBIDDEN", "You cannot register for this event. Please contact the organizer.");
    }

    const outcome = statusForNewRegistration({ state: c.state, ticket: c.availability.get(ticket.id)!, requireApproval: ticket.requireApproval });
    if (!outcome.ok) throw OUTCOME_ERROR[outcome.reason]();

    // The shared participant row is only the identity for the email; it is never rewritten. The guest's
    // details are stored on this event's registration, where only this organizer sees them.
    const participant =
      existingParticipant ??
      (await tx.participant.upsert({
        where: { email: input.email },
        update: {},
        create: { name: input.name, email: input.email },
        select: { id: true },
      }));

    const data = {
      name: input.name,
      phone: input.phone,
      organization: input.organization,
      role: input.role,
      ticketTypeId: ticket.id,
      status: outcome.status,
      notGoingReason: null,
      source: "FORM" as const,
      answers: input.answers as unknown as Prisma.InputJsonValue,
      decidedAt: null,
      decidedById: null,
      cancelledAt: null,
    };
    // A guest who cancelled re-registers on the same row (one registration per person per event).
    const registration = existing
      ? await tx.registration.update({ where: { id: existing.id }, data })
      : await tx.registration.create({
          data: { ...data, eventId, participantId: participant.id, registrationId: `REG-${generateToken(8).toUpperCase()}` },
        });

    // Public registration is event-wide (there is no day picker), so every event day is part of the guest's registration.
    await tx.registrationDay.deleteMany({ where: { registrationId: registration.id } });
    if (c.event.days.length > 0) {
      await tx.registrationDay.createMany({
        data: c.event.days.map((day) => ({ registrationId: registration.id, dayId: day.id })),
      });
    }

    await writeAudit(
      {
        userId: null,
        action: "REGISTRATION_SUBMITTED",
        entityType: "Registration",
        entityId: registration.id,
        metadata: { eventId, ticketTypeId: ticket.id, status: outcome.status, reregistered: Boolean(existing) },
      },
      tx,
    );
    return {
      submitted: true as const,
      status: outcome.status,
      registrationId: registration.registrationId,
      ticketName: visible.length > 1 ? ticket.name : null,
    };
  });
}

// ───────── Email confirmation (the public form) ─────────

const INTENT_TTL_MS = 24 * 60 * 60 * 1000;
const hashIntentToken = (token: string) => sha256(`${secretPepper()}:registration:${token}`);

/**
 * The public form. Checks everything about the event and the form (so the guest still sees "closed",
 * "sold out" or a missing answer straight away), then emails a confirmation link. Nothing is added to the
 * guest list until that link is used, so nobody can register an address they do not control.
 *
 * The answer is identical for a new address, one already registered, and one that was declined, and the
 * lookup and email run after the response when `defer` is given, so the form reveals nothing about guests.
 */
export async function requestRegistration(
  eventSlug: string,
  raw: SubmitInput,
  ctx: { ip: string; defer?: Defer },
  now: Date = new Date(),
): Promise<RequestResult> {
  await enforceRateLimit(RATE_LIMITS.registration, ctx.ip);
  const sent: RequestResult = { submitted: true, status: "CONFIRMATION_SENT" };
  if (typeof raw.honeypot === "string" && raw.honeypot.trim() !== "") return sent;

  const { eventId, input } = await parsePublicSubmission(eventSlug, raw);
  const c = await capacityContext(db, eventId, now);
  if (c.state === "CLOSED") throw OUTCOME_ERROR.CLOSED();
  const visible = c.tickets.filter((t) => !t.hiddenAt);
  const chosenId = typeof raw.ticketTypeId === "string" && raw.ticketTypeId ? raw.ticketTypeId : visible.length === 1 ? visible[0].id : "";
  const ticket = c.tickets.find((t) => t.id === chosenId);
  if (!ticket) throw new AppError("INVALID_INPUT", "Choose a ticket.");
  const outcome = statusForNewRegistration({ state: c.state, ticket: c.availability.get(ticket.id)!, requireApproval: ticket.requireApproval });
  if (!outcome.ok) throw OUTCOME_ERROR[outcome.reason]();

  const perEmail = await consumeRateLimit(RATE_LIMITS.registrationEmail, `${eventId}:${input.email}`);
  if (!perEmail.allowed) return sent; // dropped silently: no error that could be used to probe or annoy

  const payload = {
    name: input.name,
    email: input.email,
    phone: input.phone ?? "",
    organization: input.organization ?? "",
    role: input.role ?? "",
    ticketTypeId: ticket.id,
    answers: (raw.answers ?? {}) as Prisma.InputJsonObject,
  } satisfies Prisma.InputJsonObject;
  const eventName = (await db.event.findUniqueOrThrow({ where: { id: eventId }, select: { name: true } })).name;

  await runTask(ctx.defer, async () => {
    const token = generateToken(40);
    await db.registrationIntent.create({
      data: { tokenHash: hashIntentToken(token), eventId, email: input.email, payload, expiresAt: new Date(now.getTime() + INTENT_TTL_MS) },
    });
    await sendEmail({
      to: input.email,
      subject: `Confirm your registration for ${eventName}`,
      text:
        `Confirm your registration for ${eventName}:\n\n${getAppUrl()}/register/confirm?token=${token}\n\n` +
        "The link expires in 24 hours. If you did not register, ignore this email and nothing will happen.",
    });
  });
  return sent;
}

export const INTENT_TOKEN_PATTERN = /^[A-Za-z0-9]{40}$/;

/** What the confirmation page needs before the guest presses Confirm. Null when the link is unusable. */
export async function getRegistrationIntent(token: string, now: Date = new Date()) {
  if (!INTENT_TOKEN_PATTERN.test(token)) return null;
  const intent = await db.registrationIntent.findUnique({ where: { tokenHash: hashIntentToken(token) } });
  if (!intent || intent.expiresAt <= now) return null;
  const event = await db.event.findUnique({ where: { id: intent.eventId }, select: { name: true, slug: true } });
  if (!event) return null;
  return { eventName: event.name, eventSlug: event.slug, email: intent.email };
}

/**
 * The guest used the link from the email, which proves they control the address. The link works once:
 * the intent is deleted before the registration is attempted. All event rules are checked again.
 */
export async function confirmRegistration(token: string, ctx: { ip: string }, now: Date = new Date()): Promise<SubmitResult> {
  await enforceRateLimit(RATE_LIMITS.registrationConfirm, ctx.ip);
  const invalid = new AppError("NOT_FOUND", "This confirmation link is invalid or has expired. Register again from the event page.");
  if (!INTENT_TOKEN_PATTERN.test(token)) throw invalid;
  const tokenHash = hashIntentToken(token);
  const intent = await db.registrationIntent.findUnique({ where: { tokenHash } });
  if (!intent || intent.expiresAt <= now) throw invalid;
  const claimed = await db.registrationIntent.deleteMany({ where: { id: intent.id } });
  if (claimed.count === 0) throw invalid; // used in parallel
  const event = await db.event.findUnique({ where: { id: intent.eventId }, select: { slug: true } });
  if (!event) throw invalid;
  return createRegistration(event.slug, intent.payload as SubmitInput, now);
}

/** Removes confirmation links that were never used (run daily by /api/cron/cleanup). */
export async function purgeExpiredRegistrationIntents(now: Date = new Date()): Promise<number> {
  return (await db.registrationIntent.deleteMany({ where: { expiresAt: { lt: now } } })).count;
}

/** The signed-in participant's own registration for an event (for the event page card). */
export async function getGuestRegistration(participantId: string, eventId: string) {
  const reg = await db.registration.findUnique({
    where: { eventId_participantId: { eventId, participantId } },
    select: { status: true, notGoingReason: true, registrationId: true, ticketType: { select: { name: true } } },
  });
  return reg;
}

// ───────── Organizer decisions ─────────

const BLOCK_MESSAGE = {
  EVENT_FULL: "The event is at capacity. Raise the capacity or free a seat first.",
  TICKET_FULL: "This ticket is at capacity. Raise its capacity or free a seat first.",
  HAS_CERTIFICATES: "This guest already has certificates, so they stay Going.",
  HAS_ATTENDANCE: "This guest has verified attendance, so their registration must stay Going.",
  NO_CHANGE: "The guest already has this status.",
} as const;

async function registrationOf(tx: Tx, eventId: string, registrationDbId: string) {
  const reg = await tx.registration.findUnique({ where: { id: registrationDbId } });
  if (!reg || reg.eventId !== eventId) throw new AppError("NOT_FOUND", "Registration not found.");
  return reg;
}

/** Approve, decline, move to the waitlist, or change any guest's status. Capacity-guarded and audited. */
export async function changeRegistrationStatus(
  actor: Actor,
  eventId: string,
  registrationDbId: string,
  to: GuestStatus,
  reason: NotGoingReason = "DECLINED",
) {
  await assertEventAccess(actor, eventId);
  if (!["GOING", "PENDING", "WAITLIST", "NOT_GOING"].includes(to)) throw new AppError("INVALID_INPUT", "Invalid status.");
  if (to === "NOT_GOING" && reason !== "DECLINED" && reason !== "CANCELLED") throw new AppError("INVALID_INPUT", "Invalid reason.");
  await db.$transaction(async (tx) => {
    await lockEvent(tx, eventId);
    const reg = await registrationOf(tx, eventId, registrationDbId);
    await tx.$queryRaw`SELECT "id" FROM "Registration" WHERE "id" = ${reg.id} FOR UPDATE`;
    const c = await capacityContext(tx, eventId, new Date());
    if (c.event.status === "COMPLETED" || c.event.status === "CANCELLED") {
      throw new AppError("INVALID_TRANSITION", "Registration status cannot change after an event is completed or cancelled.");
    }
    const ticket = c.tickets.find((t) => t.id === reg.ticketTypeId);
    const [hasCertificates, hasAttendance] = await Promise.all([
      tx.certificate.count({ where: { eventId, participantId: reg.participantId } }),
      tx.attendance.count({ where: { eventId, participantId: reg.participantId, status: "PRESENT" } }),
    ]).then(([certificates, attendances]) => [certificates > 0, attendances > 0] as const);
    const check = canChangeStatus({
      from: reg.status,
      to,
      eventGoing: c.eventGoing,
      eventCapacity: c.event.registrationCapacity,
      ticketGoing: c.goingOn(reg.ticketTypeId),
      ticketCapacity: ticket?.capacity ?? null,
      hasCertificates,
      hasAttendance,
    });
    if (!check.ok) throw new AppError("CONFLICT", BLOCK_MESSAGE[check.reason]);
    await tx.registration.update({
      where: { id: reg.id },
      data: {
        status: to,
        notGoingReason: to === "NOT_GOING" ? reason : null,
        cancelledAt: to === "NOT_GOING" && reason === "CANCELLED" ? new Date() : null,
        decidedAt: new Date(),
        decidedById: actor.id,
      },
    });
    await writeAudit(
      {
        userId: actor.id,
        action: "REGISTRATION_STATUS_CHANGED",
        entityType: "Registration",
        entityId: reg.id,
        metadata: { eventId, participantId: reg.participantId, from: reg.status, to, ...(to === "NOT_GOING" ? { reason } : {}) },
      },
      tx,
    );
  });
}

/**
 * Approves pending guests oldest first, only while seats remain on the event and on each guest's ticket.
 * Returns how many were approved and how many are still pending for lack of space.
 */
export async function approveAllPending(actor: Actor, eventId: string): Promise<{ approved: number; remaining: number }> {
  await assertEventAccess(actor, eventId);
  return db.$transaction(async (tx) => {
    await lockEvent(tx, eventId);
    const c = await capacityContext(tx, eventId, new Date());
    if (c.event.status === "COMPLETED" || c.event.status === "CANCELLED") {
      throw new AppError("INVALID_TRANSITION", "Registrations cannot be approved after an event is completed or cancelled.");
    }
    const pending = await tx.registration.findMany({ where: { eventId, status: "PENDING" }, orderBy: { createdAt: "asc" } });
    let eventGoing = c.eventGoing;
    const ticketGoing = new Map(c.tickets.map((t) => [t.id, c.goingOn(t.id)]));
    let approved = 0;
    for (const reg of pending) {
      const ticket = c.tickets.find((t) => t.id === reg.ticketTypeId);
      const check = canChangeStatus({
        from: "PENDING",
        to: "GOING",
        eventGoing,
        eventCapacity: c.event.registrationCapacity,
        ticketGoing: ticketGoing.get(reg.ticketTypeId) ?? 0,
        ticketCapacity: ticket?.capacity ?? null,
        hasCertificates: false,
        hasAttendance: false,
      });
      if (!check.ok) continue;
      await tx.registration.update({ where: { id: reg.id }, data: { status: "GOING", notGoingReason: null, decidedAt: new Date(), decidedById: actor.id } });
      await writeAudit(
        {
          userId: actor.id,
          action: "REGISTRATION_STATUS_CHANGED",
          entityType: "Registration",
          entityId: reg.id,
          metadata: { eventId, participantId: reg.participantId, from: "PENDING", to: "GOING", bulk: true },
        },
        tx,
      );
      eventGoing++;
      ticketGoing.set(reg.ticketTypeId, (ticketGoing.get(reg.ticketTypeId) ?? 0) + 1);
      approved++;
    }
    return { approved, remaining: pending.length - approved };
  });
}

// ───────── Organizer removal ─────────

/** Remove registrations only when no attendance or certificate history would be orphaned. */
export async function removeRegistrations(actor: Actor, eventId: string, registrationDbIds: string[]): Promise<number> {
  await assertEventAccess(actor, eventId);
  if (!Array.isArray(registrationDbIds) || registrationDbIds.length === 0 || registrationDbIds.some((id) => typeof id !== "string" || !id)) {
    throw new AppError("INVALID_INPUT", "Choose at least one valid registration.");
  }
  const ids = [...new Set(registrationDbIds)];
  if (ids.length > 500) throw new AppError("INVALID_INPUT", "At most 500 registrations can be removed at once.");

  return db.$transaction(async (tx) => {
    await lockEvent(tx, eventId);
    const event = await tx.event.findUniqueOrThrow({ where: { id: eventId }, select: { status: true } });
    if (event.status === "COMPLETED") {
      throw new AppError("CONFLICT", "Completed-event registrations are retained as the attendance-quality record.");
    }
    await tx.$queryRaw(Prisma.sql`
      SELECT "id" FROM "Registration"
      WHERE "eventId" = ${eventId} AND "id" IN (${Prisma.join(ids)})
      FOR UPDATE
    `);
    const registrations = await tx.registration.findMany({
      where: { eventId, id: { in: ids } },
      select: { id: true, participantId: true, registrationId: true },
    });
    if (registrations.length !== ids.length) throw new AppError("NOT_FOUND", "One or more registrations were not found.");

    const participantIds = registrations.map((registration) => registration.participantId);
    const [attendanceCount, certificateCount] = await Promise.all([
      tx.attendance.count({ where: { eventId, participantId: { in: participantIds } } }),
      tx.certificate.count({ where: { eventId, participantId: { in: participantIds } } }),
    ]);
    if (attendanceCount > 0 || certificateCount > 0) {
      throw new AppError("CONFLICT", "Registrations with attendance or certificate history cannot be removed.");
    }

    await tx.registration.deleteMany({ where: { eventId, id: { in: ids } } });
    for (const registration of registrations) {
      await writeAudit(
        {
          userId: actor.id,
          action: "REGISTRATION_REMOVED",
          entityType: "Registration",
          entityId: registration.id,
          metadata: { eventId, participantId: registration.participantId, registrationId: registration.registrationId },
        },
        tx,
      );
    }
    return registrations.length;
  });
}

// ───────── Guest cancelling ─────────

/** The guest cancels from the certificate portal. Seats are not refilled automatically from the waitlist. */
export async function cancelRegistration(participantId: string, eventId: string) {
  await enforceRateLimit(RATE_LIMITS.registrationCancel, participantId);
  await db.$transaction(async (tx) => {
    await lockEvent(tx, eventId);
    const reg = await tx.registration.findUnique({ where: { eventId_participantId: { eventId, participantId } } });
    if (!reg) throw new AppError("NOT_FOUND", "Registration not found.");
    await tx.$queryRaw`SELECT "id" FROM "Registration" WHERE "id" = ${reg.id} FOR UPDATE`;
    const event = await tx.event.findUniqueOrThrow({ where: { id: eventId }, select: { allowGuestCancel: true, status: true } });
    if (event.status === "COMPLETED" || event.status === "CANCELLED") {
      throw new AppError("CONFLICT", "Registration management is closed because this event is completed or cancelled.");
    }
    const checkedIn = (await tx.attendance.count({ where: { eventId, participantId, status: "PRESENT" } })) > 0;
    if (!canGuestCancel({ allowGuestCancel: event.allowGuestCancel, status: reg.status, checkedIn })) {
      throw new AppError(
        "CONFLICT",
        checkedIn ? "You have already checked in, so this registration cannot be cancelled." : "This registration cannot be cancelled. Please contact the organizer.",
      );
    }
    await tx.registration.update({
      where: { id: reg.id },
      data: { status: "NOT_GOING", notGoingReason: "CANCELLED", cancelledAt: new Date() },
    });
    await writeAudit(
      {
        userId: null,
        action: "REGISTRATION_CANCELLED",
        entityType: "Registration",
        entityId: reg.id,
        metadata: { eventId, participantId, from: reg.status },
      },
      tx,
    );
  });
}
