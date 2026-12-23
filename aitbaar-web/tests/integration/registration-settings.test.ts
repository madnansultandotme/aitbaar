import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db/client";
import { deleteAuditLogs } from "../helpers/cleanup";
import { AppError } from "@/lib/errors";
import type { Actor } from "@/lib/auth/access";
import { createEvent } from "@/server/services/event.service";
import {
  addQuestion,
  createTicketType,
  deleteQuestion,
  deleteTicketType,
  getRegistrationSetup,
  moveTicketType,
  setTicketTypeHidden,
  updateQuestion,
  updateRegistrationSettings,
  updateTicketType,
} from "@/server/services/registration-settings.service";

const run = `rg${Date.now().toString(36)}`;
const email = (n: string) => `${n}.${run}@aitbaar-test.example`;
const userIds: string[] = [];
let host: Actor;
let other: Actor;
let eventId: string;
let standardId: string;

async function expectCode(promise: Promise<unknown>, code: string) {
  const err = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(err, `expected AppError ${code}`).toBeInstanceOf(AppError);
  expect((err as AppError).code).toBe(code);
}

async function makeUser(name: string): Promise<Actor> {
  const u = await db.user.create({ data: { id: `${run}-${name}`, name, email: email(name), role: "HOST", emailVerified: true } });
  userIds.push(u.id);
  return { id: u.id, name: u.name, email: u.email, role: u.role };
}

const settings = {
  enabled: true,
  capacity: "50",
  waitlistEnabled: true,
  allowGuestCancel: true,
  fields: { phone: "REQUIRED", organization: "OPTIONAL", role: "HIDDEN" },
};

beforeAll(async () => {
  host = await makeUser("host");
  other = await makeUser("other");
  const event = await createEvent(host, { name: `Reg settings ${run}`, date: "2026-12-30" });
  eventId = event.id;
  standardId = (await db.ticketType.findFirstOrThrow({ where: { eventId } })).id;
});

afterAll(async () => {
  const events = await db.event.findMany({ where: { createdById: { in: userIds } }, select: { id: true } });
  const eventIds = events.map((e) => e.id);
  const tickets = await db.ticketType.findMany({ where: { eventId: { in: eventIds } }, select: { id: true } });
  await deleteAuditLogs({
    where: { OR: [{ userId: { in: userIds } }, { entityId: { in: [...eventIds, ...tickets.map((t) => t.id)] } }] },
  });
  await db.event.deleteMany({ where: { id: { in: eventIds } } });
  await db.participant.deleteMany({ where: { email: { endsWith: "@aitbaar-test.example" }, AND: { email: { contains: run } } } });
  await db.user.deleteMany({ where: { id: { in: userIds } } });
  await db.$disconnect();
});

describe("registration settings", () => {
  it("saves settings and writes an audit entry", async () => {
    await updateRegistrationSettings(host, eventId, settings);
    const setup = await getRegistrationSetup(host, eventId);
    expect(setup.settings).toEqual({
      enabled: true,
      capacity: 50,
      waitlistEnabled: true,
      allowGuestCancel: true,
      fields: { phone: "REQUIRED", organization: "OPTIONAL", role: "HIDDEN" },
    });
    expect(await db.auditLog.count({ where: { action: "REGISTRATION_SETTINGS_UPDATED", entityId: eventId } })).toBe(1);
  });

  it("rejects invalid settings", async () => {
    await expectCode(updateRegistrationSettings(host, eventId, { ...settings, capacity: "0" }), "INVALID_INPUT");
    await expectCode(updateRegistrationSettings(host, eventId, { ...settings, fields: { ...settings.fields, phone: "ALWAYS" } }), "INVALID_INPUT");
  });

  it("is limited to the event's organizer", async () => {
    await expectCode(getRegistrationSetup(other, eventId), "NOT_FOUND");
    await expectCode(updateRegistrationSettings(other, eventId, settings), "NOT_FOUND");
    await expectCode(createTicketType(other, eventId, { name: "Sneaky" }), "NOT_FOUND");
    await expectCode(addQuestion(other, eventId, { type: "SHORT_TEXT", label: "x", config: {} }), "NOT_FOUND");
    // A ticket id from this event cannot be edited through another event.
    const otherEvent = await createEvent(other, { name: `Other ${run}`, date: "2026-12-30" });
    await expectCode(updateTicketType(other, otherEvent.id, standardId, { name: "Hijack" }), "NOT_FOUND");
  });
});

describe("ticket types", () => {
  let studentId: string;
  let proId: string;

  it("adds tickets in order with their own rules", async () => {
    const student = await createTicketType(host, eventId, { name: "Student", capacity: "30", requireApproval: true });
    const pro = await createTicketType(host, eventId, {
      name: "Professional",
      capacity: 20,
      salesStartAt: "2026-12-01T09:00:00.000Z",
      salesEndAt: "2026-12-29T18:00:00.000Z",
    });
    studentId = student.id;
    proId = pro.id;
    const setup = await getRegistrationSetup(host, eventId);
    expect(setup.tickets.map((t) => t.name)).toEqual(["Standard", "Student", "Professional"]);
    expect(setup.tickets[1]).toMatchObject({ capacity: 30, requireApproval: true });
    expect(setup.tickets[2].salesEndAt?.toISOString()).toBe("2026-12-29T18:00:00.000Z");
    expect(await db.auditLog.count({ where: { action: "TICKET_TYPE_UPDATED", entityId: { in: [studentId, proId] } } })).toBe(2);
  });

  it("validates ticket input", async () => {
    await expectCode(createTicketType(host, eventId, { name: "" }), "INVALID_INPUT");
    await expectCode(
      updateTicketType(host, eventId, proId, { name: "Pro", salesStartAt: "2026-12-10T00:00:00Z", salesEndAt: "2026-12-09T00:00:00Z" }),
      "INVALID_INPUT",
    );
  });

  it("reorders tickets", async () => {
    await moveTicketType(host, eventId, proId, "up");
    expect((await getRegistrationSetup(host, eventId)).tickets.map((t) => t.name)).toEqual(["Standard", "Professional", "Student"]);
  });

  it("keeps at least one visible ticket", async () => {
    await setTicketTypeHidden(host, eventId, standardId, true);
    await setTicketTypeHidden(host, eventId, proId, true);
    await expectCode(setTicketTypeHidden(host, eventId, studentId, true), "CONFLICT");
    await expectCode(deleteTicketType(host, eventId, studentId), "CONFLICT");
    await setTicketTypeHidden(host, eventId, proId, false);
  });

  it("deletes a ticket only while nobody registered on it", async () => {
    const p = await db.participant.create({ data: { name: "Guest", email: email("guest") } });
    await db.registration.create({ data: { eventId, participantId: p.id, registrationId: `R-${run}`, ticketTypeId: proId, name: p.name } });
    await expectCode(deleteTicketType(host, eventId, proId), "CONFLICT");
    await deleteTicketType(host, eventId, studentId);
    expect(await db.ticketType.count({ where: { id: studentId } })).toBe(0);
  });
});

describe("questions", () => {
  let sizeId: string;

  it("adds questions of each kind", async () => {
    const size = await addQuestion(host, eventId, { type: "SINGLE_CHOICE", label: "T-shirt size", required: true, config: { options: ["S", "M", "L"] } });
    sizeId = size.id;
    await addQuestion(host, eventId, { type: "SOCIAL", label: "LinkedIn", config: { platform: "LINKEDIN" } });
    await addQuestion(host, eventId, {
      type: "TERMS",
      label: "Code of conduct",
      required: true,
      config: { content: "TEXT", text: "Be kind.", showBeforeAccept: true, requireSignature: true },
    });
    const setup = await getRegistrationSetup(host, eventId);
    expect(setup.questions.map((q) => q.label)).toEqual(["T-shirt size", "LinkedIn", "Code of conduct"]);
    expect(setup.questions[2].config).toMatchObject({ requireSignature: true });
  });

  it("rejects invalid question settings", async () => {
    await expectCode(addQuestion(host, eventId, { type: "MULTI_CHOICE", label: "Pick", config: { options: [] } }), "INVALID_INPUT");
    await expectCode(addQuestion(host, eventId, { type: "BOGUS", label: "Pick", config: {} }), "INVALID_INPUT");
  });

  it("locks a question's type once it has answers, but still allows other edits and deletion", async () => {
    const reg = await db.registration.findFirstOrThrow({ where: { eventId } });
    await db.registration.update({
      where: { id: reg.id },
      data: { answers: [{ questionId: sizeId, label: "T-shirt size", type: "SINGLE_CHOICE", value: "M" }] },
    });
    expect((await getRegistrationSetup(host, eventId)).questions[0].answers).toBe(1);

    await expectCode(updateQuestion(host, eventId, sizeId, { type: "SHORT_TEXT", label: "Size", config: {} }), "CONFLICT");
    await updateQuestion(host, eventId, sizeId, { type: "SINGLE_CHOICE", label: "Shirt size", required: true, config: { options: ["S", "M", "L", "XL"] } });

    await deleteQuestion(host, eventId, sizeId);
    // The guest's answer, with its label, is kept.
    const after = await db.registration.findUniqueOrThrow({ where: { id: reg.id } });
    expect(after.answers).toEqual([{ questionId: sizeId, label: "T-shirt size", type: "SINGLE_CHOICE", value: "M" }]);
    expect((await getRegistrationSetup(host, eventId)).questions.map((q) => q.label)).toEqual(["LinkedIn", "Code of conduct"]);
  });
});
