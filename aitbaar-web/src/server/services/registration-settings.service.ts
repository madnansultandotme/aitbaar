import { db, type DbClient } from "@/lib/db/client";
import { AppError } from "@/lib/errors";
import { assertEventAccess, type Actor } from "@/lib/auth/access";
import { MAX_TICKET_TYPES, ticketTypeSchema } from "@/lib/registration/tickets";
import { parseFieldSettings, registrationSettingsSchema } from "@/lib/registration/settings";
import { MAX_QUESTIONS, parseQuestionInput, readQuestion } from "@/lib/registration/questions";
import { writeAudit } from "./audit.service";
import type { Prisma } from "@/generated/prisma/client";

function invalid(issues: { message: string }[] | undefined, fallback: string): never {
  throw new AppError("INVALID_INPUT", issues?.[0]?.message ?? fallback);
}

/** How many registrations answered each question (answers are a JSON array of { questionId, ... }). */
export async function answerCountsByQuestion(eventId: string, client: DbClient = db): Promise<Map<string, number>> {
  const rows = await client.$queryRaw<{ qid: string; n: bigint }[]>`
    SELECT elem->>'questionId' AS qid, COUNT(*) AS n
    FROM "Registration" r, jsonb_array_elements(CASE WHEN jsonb_typeof(r."answers") = 'array' THEN r."answers" ELSE '[]'::jsonb END) elem
    WHERE r."eventId" = ${eventId}
    GROUP BY 1`;
  return new Map(rows.map((r) => [r.qid, Number(r.n)]));
}

/** Everything the organizer's Registration tab shows. */
export async function getRegistrationSetup(actor: Actor, eventId: string) {
  await assertEventAccess(actor, eventId);
  const [event, tickets, questions, goingByTicket, regsByTicket, answered] = await Promise.all([
    db.event.findUniqueOrThrow({
      where: { id: eventId },
      select: {
        registrationEnabled: true,
        registrationCapacity: true,
        waitlistEnabled: true,
        allowGuestCancel: true,
        registrationFields: true,
      },
    }),
    db.ticketType.findMany({ where: { eventId }, orderBy: [{ position: "asc" }, { createdAt: "asc" }] }),
    db.registrationQuestion.findMany({ where: { eventId }, orderBy: [{ position: "asc" }, { createdAt: "asc" }] }),
    db.registration.groupBy({ by: ["ticketTypeId"], where: { eventId, status: "GOING" }, _count: { _all: true } }),
    db.registration.groupBy({ by: ["ticketTypeId"], where: { eventId }, _count: { _all: true } }),
    answerCountsByQuestion(eventId),
  ]);
  const count = (rows: { ticketTypeId: string; _count: { _all: number } }[], id: string) =>
    rows.find((r) => r.ticketTypeId === id)?._count._all ?? 0;
  const going = goingByTicket.reduce((s, r) => s + r._count._all, 0);
  return {
    settings: {
      enabled: event.registrationEnabled,
      capacity: event.registrationCapacity,
      waitlistEnabled: event.waitlistEnabled,
      allowGuestCancel: event.allowGuestCancel,
      fields: parseFieldSettings(event.registrationFields),
    },
    going,
    tickets: tickets.map((t) => ({
      ...t,
      going: count(goingByTicket, t.id),
      registrations: count(regsByTicket, t.id),
    })),
    questions: questions.map((q) => ({ ...readQuestion(q), answers: answered.get(q.id) ?? 0 })),
  };
}

export async function updateRegistrationSettings(actor: Actor, eventId: string, raw: unknown) {
  await assertEventAccess(actor, eventId);
  const parsed = registrationSettingsSchema.safeParse(raw);
  if (!parsed.success) invalid(parsed.error.issues, "Invalid registration settings.");
  const s = parsed.data;
  await db.$transaction(async (tx) => {
    await tx.event.update({
      where: { id: eventId },
      data: {
        registrationEnabled: s.enabled,
        registrationCapacity: s.capacity,
        waitlistEnabled: s.waitlistEnabled,
        allowGuestCancel: s.allowGuestCancel,
        registrationFields: s.fields,
      },
    });
    await writeAudit(
      { userId: actor.id, action: "REGISTRATION_SETTINGS_UPDATED", entityType: "Event", entityId: eventId, metadata: { settings: s } },
      tx,
    );
  });
}

// ───────── Ticket types ─────────

async function ticketOf(eventId: string, ticketId: string, client: DbClient = db) {
  const t = await client.ticketType.findUnique({ where: { id: ticketId } });
  if (!t || t.eventId !== eventId) throw new AppError("NOT_FOUND", "Ticket type not found.");
  return t;
}

async function auditTicket(tx: Prisma.TransactionClient, actor: Actor, ticketId: string, metadata: Prisma.InputJsonObject) {
  await writeAudit({ userId: actor.id, action: "TICKET_TYPE_UPDATED", entityType: "TicketType", entityId: ticketId, metadata }, tx);
}

export async function createTicketType(actor: Actor, eventId: string, raw: unknown) {
  await assertEventAccess(actor, eventId);
  const parsed = ticketTypeSchema.safeParse(raw);
  if (!parsed.success) invalid(parsed.error.issues, "Invalid ticket type.");
  return db.$transaction(async (tx) => {
    const existing = await tx.ticketType.findMany({ where: { eventId }, select: { position: true } });
    if (existing.length >= MAX_TICKET_TYPES) throw new AppError("INVALID_INPUT", `An event can have at most ${MAX_TICKET_TYPES} ticket types.`);
    const position = existing.reduce((m, t) => Math.max(m, t.position), -1) + 1;
    const ticket = await tx.ticketType.create({ data: { eventId, position, ...parsed.data } });
    await auditTicket(tx, actor, ticket.id, { op: "created", eventId, name: ticket.name });
    return ticket;
  });
}

export async function updateTicketType(actor: Actor, eventId: string, ticketId: string, raw: unknown) {
  await assertEventAccess(actor, eventId);
  await ticketOf(eventId, ticketId);
  const parsed = ticketTypeSchema.safeParse(raw);
  if (!parsed.success) invalid(parsed.error.issues, "Invalid ticket type.");
  return db.$transaction(async (tx) => {
    // Changes apply to new registrations only: existing guests keep their status even if approval or capacity change.
    const ticket = await tx.ticketType.update({ where: { id: ticketId }, data: parsed.data });
    await auditTicket(tx, actor, ticketId, { op: "updated", eventId, name: ticket.name });
    return ticket;
  });
}

export async function moveTicketType(actor: Actor, eventId: string, ticketId: string, direction: "up" | "down") {
  await assertEventAccess(actor, eventId);
  await ticketOf(eventId, ticketId);
  await db.$transaction(async (tx) => {
    const list = await tx.ticketType.findMany({ where: { eventId }, orderBy: [{ position: "asc" }, { createdAt: "asc" }], select: { id: true } });
    const i = list.findIndex((t) => t.id === ticketId);
    const j = direction === "up" ? i - 1 : i + 1;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    for (const [position, t] of list.entries()) await tx.ticketType.update({ where: { id: t.id }, data: { position } });
  });
}

export async function setTicketTypeHidden(actor: Actor, eventId: string, ticketId: string, hidden: boolean) {
  await assertEventAccess(actor, eventId);
  await db.$transaction(async (tx) => {
    const ticket = await ticketOf(eventId, ticketId, tx);
    if (hidden && !ticket.hiddenAt) {
      const visible = await tx.ticketType.count({ where: { eventId, hiddenAt: null } });
      if (visible <= 1) throw new AppError("CONFLICT", "At least one ticket type must stay visible to guests.");
    }
    await tx.ticketType.update({ where: { id: ticketId }, data: { hiddenAt: hidden ? (ticket.hiddenAt ?? new Date()) : null } });
    await auditTicket(tx, actor, ticketId, { op: hidden ? "hidden" : "shown", eventId, name: ticket.name });
  });
}

/** Only a ticket nobody has registered on can be deleted (as in Luma); otherwise hide it. */
export async function deleteTicketType(actor: Actor, eventId: string, ticketId: string) {
  await assertEventAccess(actor, eventId);
  await db.$transaction(async (tx) => {
    const ticket = await ticketOf(eventId, ticketId, tx);
    if ((await tx.registration.count({ where: { ticketTypeId: ticketId } })) > 0) {
      throw new AppError("CONFLICT", "Guests have registered on this ticket type. Hide it instead.");
    }
    if (!ticket.hiddenAt && (await tx.ticketType.count({ where: { eventId, hiddenAt: null } })) <= 1) {
      throw new AppError("CONFLICT", "At least one ticket type must stay visible to guests.");
    }
    await tx.ticketType.delete({ where: { id: ticketId } });
    await auditTicket(tx, actor, ticketId, { op: "deleted", eventId, name: ticket.name });
  });
}

// ───────── Questions ─────────

async function questionOf(eventId: string, questionId: string, client: DbClient = db) {
  const q = await client.registrationQuestion.findUnique({ where: { id: questionId } });
  if (!q || q.eventId !== eventId) throw new AppError("NOT_FOUND", "Question not found.");
  return q;
}

async function auditQuestion(tx: Prisma.TransactionClient, actor: Actor, eventId: string, metadata: Prisma.InputJsonObject) {
  await writeAudit({ userId: actor.id, action: "REGISTRATION_SETTINGS_UPDATED", entityType: "Event", entityId: eventId, metadata }, tx);
}

function parseQuestion(raw: unknown) {
  const r = parseQuestionInput(raw);
  if (!r.ok) throw new AppError("INVALID_INPUT", r.error);
  return r.value;
}

export async function addQuestion(actor: Actor, eventId: string, raw: unknown) {
  await assertEventAccess(actor, eventId);
  const q = parseQuestion(raw);
  return db.$transaction(async (tx) => {
    const existing = await tx.registrationQuestion.findMany({ where: { eventId }, select: { position: true } });
    if (existing.length >= MAX_QUESTIONS) throw new AppError("INVALID_INPUT", `A form can have at most ${MAX_QUESTIONS} questions.`);
    const position = existing.reduce((m, x) => Math.max(m, x.position), -1) + 1;
    const created = await tx.registrationQuestion.create({
      data: { eventId, position, type: q.type, label: q.label, helpText: q.helpText, required: q.required, config: q.config as Prisma.InputJsonValue },
    });
    await auditQuestion(tx, actor, eventId, { op: "question_added", questionId: created.id, label: q.label, type: q.type });
    return created;
  });
}

/** A question's type is locked once anyone has answered it, so stored answers keep their meaning. */
export async function updateQuestion(actor: Actor, eventId: string, questionId: string, raw: unknown) {
  await assertEventAccess(actor, eventId);
  const before = await questionOf(eventId, questionId);
  const q = parseQuestion(raw);
  if (q.type !== before.type && ((await answerCountsByQuestion(eventId)).get(questionId) ?? 0) > 0) {
    throw new AppError("CONFLICT", "Guests have answered this question, so its type cannot change. Add a new question instead.");
  }
  return db.$transaction(async (tx) => {
    const updated = await tx.registrationQuestion.update({
      where: { id: questionId },
      data: { type: q.type, label: q.label, helpText: q.helpText, required: q.required, config: q.config as Prisma.InputJsonValue },
    });
    await auditQuestion(tx, actor, eventId, { op: "question_updated", questionId, label: q.label, type: q.type });
    return updated;
  });
}

export async function moveQuestion(actor: Actor, eventId: string, questionId: string, direction: "up" | "down") {
  await assertEventAccess(actor, eventId);
  await questionOf(eventId, questionId);
  await db.$transaction(async (tx) => {
    const list = await tx.registrationQuestion.findMany({
      where: { eventId },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
      select: { id: true },
    });
    const i = list.findIndex((x) => x.id === questionId);
    const j = direction === "up" ? i - 1 : i + 1;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    for (const [position, x] of list.entries()) await tx.registrationQuestion.update({ where: { id: x.id }, data: { position } });
  });
}

/**
 * Deleting is allowed even after guests answered (as in Luma): their answers stay on the registration
 * (with the label snapshot) and remain visible per guest, but drop out of future CSV exports.
 */
export async function deleteQuestion(actor: Actor, eventId: string, questionId: string) {
  await assertEventAccess(actor, eventId);
  await db.$transaction(async (tx) => {
    const q = await questionOf(eventId, questionId, tx);
    await tx.registrationQuestion.delete({ where: { id: questionId } });
    await auditQuestion(tx, actor, eventId, { op: "question_deleted", questionId, label: q.label, type: q.type });
  });
}
