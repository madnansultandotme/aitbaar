import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db/client";
import { deleteAuditLogs } from "../helpers/cleanup";
import { AppError } from "@/lib/errors";
import type { Actor } from "@/lib/auth/access";
import { createEvent, transitionEvent } from "@/server/services/event.service";
import { importParticipants } from "@/server/services/participant.service";
import { markAttendance, openAttendance } from "@/server/services/attendance.service";
import { addQuestion, createTicketType, updateRegistrationSettings } from "@/server/services/registration-settings.service";
import { getPublicRegistration, submitRegistration, type SubmitInput } from "@/server/services/registration.service";
import { getPublicEvent } from "@/server/services/organizer-profile.service";

const run = `rsub${Date.now().toString(36)}`;
const email = (n: string) => `${n}.${run}@aitbaar-test.example`;
let n = 0;
const ip = () => `test-${run}-${n++}`;
const userIds: string[] = [];
let host: Actor;

async function errorCode(promise: Promise<unknown>) {
  const err = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  return err instanceof AppError ? err.code : err ? `OTHER:${String(err)}` : null;
}

async function expectCode(promise: Promise<unknown>, code: string) {
  expect(await errorCode(promise)).toBe(code);
}

const on = { enabled: true, capacity: "", waitlistEnabled: false, allowGuestCancel: true, fields: { phone: "OPTIONAL", organization: "OPTIONAL", role: "OPTIONAL" } };

/** A published event with registration on, plus its default ticket id. */
async function liveEvent(name: string, opts: { date?: string; capacity?: string; waitlist?: boolean } = {}) {
  const event = await createEvent(host, { name: `${name} ${run}`, date: opts.date ?? "2026-12-30" });
  await transitionEvent(host, event.id, "PUBLISHED");
  await updateRegistrationSettings(host, event.id, { ...on, capacity: opts.capacity ?? "", waitlistEnabled: opts.waitlist ?? false });
  const ticket = await db.ticketType.findFirstOrThrow({ where: { eventId: event.id } });
  return { event, ticketId: ticket.id };
}

const submit = (slug: string, input: SubmitInput) => submitRegistration(slug, input, { ip: ip() });

beforeAll(async () => {
  const u = await db.user.create({ data: { id: `${run}-host`, name: "Host", email: email("host"), role: "HOST", emailVerified: true } });
  userIds.push(u.id);
  host = { id: u.id, name: u.name, email: u.email, role: u.role };
});

afterAll(async () => {
  const events = await db.event.findMany({ where: { createdById: { in: userIds } }, select: { id: true } });
  const eventIds = events.map((e) => e.id);
  const regs = await db.registration.findMany({ where: { eventId: { in: eventIds } }, select: { id: true, participantId: true } });
  const tickets = await db.ticketType.findMany({ where: { eventId: { in: eventIds } }, select: { id: true } });
  await deleteAuditLogs({
    where: { OR: [{ userId: { in: userIds } }, { entityId: { in: [...eventIds, ...regs.map((r) => r.id), ...tickets.map((t) => t.id)] } }] },
  }, { eventIds, participantIds: regs.map((r) => r.participantId) });
  await db.event.deleteMany({ where: { id: { in: eventIds } } });
  await db.participant.deleteMany({ where: { email: { endsWith: "@aitbaar-test.example", contains: run } } });
  await db.throttle.deleteMany({ where: { key: { contains: run } } });
  await db.user.deleteMany({ where: { id: { in: userIds } } });
  await db.$disconnect();
});

describe("registering from the event page", () => {
  it("registers a guest as GOING and lets them check in", async () => {
    const { event } = await liveEvent("Instant");
    const result = await submit(event.slug, { name: "Ayesha", email: email("ayesha") });
    expect(result).toMatchObject({ submitted: true, status: "GOING", ticketName: null });
    expect(result.registrationId).toMatch(/^REG-[A-Z0-9]{8}$/);
    const reg = await db.registration.findFirstOrThrow({ where: { eventId: event.id } });
    expect(reg).toMatchObject({ status: "GOING", source: "FORM" });
    expect(await db.auditLog.count({ where: { action: "REGISTRATION_SUBMITTED", entityId: reg.id, userId: null } })).toBe(1);

    await openAttendance(host, event.id);
    await expect(markAttendance(event.attendanceToken, email("ayesha"), { ip: ip() })).resolves.toMatchObject({ dayNumber: 1 });
  });

  it("never lets two guests take the same last seat", async () => {
    const full = await liveEvent("Race full", { capacity: "3" });
    const results = await Promise.all(
      Array.from({ length: 10 }, (_, i) => errorCode(submit(full.event.slug, { name: `Racer ${i}`, email: email(`racer${i}`) }))),
    );
    expect(results.filter((r) => r === null)).toHaveLength(3);
    expect(results.filter((r) => r === "REGISTRATION_FULL")).toHaveLength(7);
    expect(await db.registration.count({ where: { eventId: full.event.id, status: "GOING" } })).toBe(3);

    const wait = await liveEvent("Race waitlist", { capacity: "3", waitlist: true });
    const outcomes = await Promise.all(
      Array.from({ length: 10 }, (_, i) => submit(wait.event.slug, { name: `Waiter ${i}`, email: email(`waiter${i}`) })),
    );
    expect(outcomes.filter((o) => o.status === "GOING")).toHaveLength(3);
    expect(outcomes.filter((o) => o.status === "WAITLIST")).toHaveLength(7);
    expect((await getPublicRegistration(wait.event.id)).state).toBe("WAITLIST");
  }, 180_000);

  it("enforces ticket capacity on its own, and a sold-out ticket does not start the waitlist", async () => {
    const { event, ticketId } = await liveEvent("Tickets", { waitlist: true });
    const vip = await createTicketType(host, event.id, { name: "VIP", capacity: "1" });
    await submit(event.slug, { name: "First VIP", email: email("vip1"), ticketTypeId: vip.id });
    await expectCode(submit(event.slug, { name: "Second VIP", email: email("vip2"), ticketTypeId: vip.id }), "REGISTRATION_FULL");
    expect((await getPublicRegistration(event.id)).state).toBe("OPEN");
    await expect(submit(event.slug, { name: "Standard", email: email("std1"), ticketTypeId: ticketId })).resolves.toMatchObject({
      status: "GOING",
      ticketName: "Standard",
    });
    // With more than one ticket, the guest must choose one.
    await expectCode(submit(event.slug, { name: "No ticket", email: email("noticket") }), "INVALID_INPUT");
    // A ticket from another event is rejected.
    const other = await liveEvent("Other");
    await expectCode(submit(event.slug, { name: "Wrong", email: email("wrong"), ticketTypeId: other.ticketId }), "INVALID_INPUT");
  });

  it("puts guests on an approval ticket in PENDING even when seats are free", async () => {
    const { event } = await liveEvent("Approval", { capacity: "50" });
    const student = await createTicketType(host, event.id, { name: "Student", requireApproval: true });
    await expect(submit(event.slug, { name: "Student", email: email("student"), ticketTypeId: student.id })).resolves.toMatchObject({ status: "PENDING" });
  });

  it("is closed outside the sales window, after the last day, when switched off and on drafts", async () => {
    const windowed = await liveEvent("Window");
    await db.ticketType.update({ where: { id: windowed.ticketId }, data: { salesEndAt: new Date(Date.now() - 60_000) } });
    await expectCode(submit(windowed.event.slug, { name: "Late", email: email("late") }), "REGISTRATION_CLOSED");
    await db.ticketType.update({ where: { id: windowed.ticketId }, data: { salesEndAt: null, salesStartAt: new Date(Date.now() + 86_400_000) } });
    await expectCode(submit(windowed.event.slug, { name: "Early", email: email("early") }), "REGISTRATION_CLOSED");
    expect((await getPublicRegistration(windowed.event.id)).reason).toBe("NOT_YET_ON_SALE");

    const past = await liveEvent("Past", { date: "2026-01-10" });
    await expectCode(submit(past.event.slug, { name: "Past", email: email("past") }), "REGISTRATION_CLOSED");

    const off = await liveEvent("Off");
    await updateRegistrationSettings(host, off.event.id, { ...on, enabled: false });
    await expectCode(submit(off.event.slug, { name: "Off", email: email("off") }), "REGISTRATION_CLOSED");

    const draft = await createEvent(host, { name: `Draft ${run}`, date: "2026-12-30" });
    await updateRegistrationSettings(host, draft.id, on);
    await expectCode(submit(draft.slug, { name: "Draft", email: email("draft") }), "NOT_FOUND");
  });

  it("handles repeat, declined and cancelled guests, and never overwrites stored details", async () => {
    const { event } = await liveEvent("Repeat");
    await importParticipants(host, event.id, `name,email,organization\nOriginal Name,${email("known")},Acme\n`);
    await expectCode(submit(event.slug, { name: "Impostor", email: email("known") }), "ALREADY_REGISTERED");

    const other = await liveEvent("Repeat other");
    await submit(other.event.slug, { name: "Impostor", email: email("known"), organization: "Evil Inc" });
    // The shared identity row is never rewritten, and details live on each event's own registration.
    const p = await db.participant.findUniqueOrThrow({ where: { email: email("known") } });
    expect(p).toMatchObject({ name: "Original Name", organization: null });
    const firstReg = await db.registration.findFirstOrThrow({ where: { eventId: event.id, participantId: p.id } });
    expect(firstReg).toMatchObject({ name: "Original Name", organization: "Acme" });
    const otherReg = await db.registration.findFirstOrThrow({ where: { eventId: other.event.id, participantId: p.id } });
    expect(otherReg).toMatchObject({ name: "Impostor", organization: "Evil Inc" });

    await submit(other.event.slug, { name: "Declined", email: email("declined") });
    await db.registration.updateMany({
      where: { eventId: other.event.id, participant: { email: email("declined") } },
      data: { status: "NOT_GOING", notGoingReason: "DECLINED" },
    });
    await expectCode(submit(other.event.slug, { name: "Declined", email: email("declined") }), "FORBIDDEN");

    const first = await submit(other.event.slug, { name: "Canceller", email: email("canceller") });
    await db.registration.updateMany({
      where: { eventId: other.event.id, participant: { email: email("canceller") } },
      data: { status: "NOT_GOING", notGoingReason: "CANCELLED", cancelledAt: new Date() },
    });
    const again = await submit(other.event.slug, { name: "Canceller", email: email("canceller") });
    expect(again).toMatchObject({ status: "GOING", registrationId: first.registrationId });
    const rows = await db.registration.findMany({ where: { eventId: other.event.id, participant: { email: email("canceller") } } });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ notGoingReason: null, cancelledAt: null });
  });

  it("validates and stores answers with label snapshots", async () => {
    const { event } = await liveEvent("Questions");
    await updateRegistrationSettings(host, event.id, { ...on, fields: { phone: "REQUIRED", organization: "HIDDEN", role: "OPTIONAL" } });
    const size = await addQuestion(host, event.id, { type: "SINGLE_CHOICE", label: "T-shirt size", required: true, config: { options: ["S", "M"] } });
    const terms = await addQuestion(host, event.id, {
      type: "TERMS",
      label: "Code of conduct",
      required: true,
      config: { content: "TEXT", text: "Be kind", requireSignature: true },
    });
    const base = { name: "Q Guest", email: email("qguest"), phone: "0300 1234567" };
    await expectCode(submit(event.slug, { ...base, phone: "", answers: { [size.id]: "M", [terms.id]: { accepted: "on", signature: "Q" } } }), "INVALID_INPUT");
    await expectCode(submit(event.slug, { ...base, answers: { [size.id]: "XL", [terms.id]: { accepted: "on", signature: "Q" } } }), "INVALID_INPUT");
    await expectCode(submit(event.slug, { ...base, answers: { [size.id]: "M", [terms.id]: { accepted: "on", signature: "" } } }), "INVALID_INPUT");
    await submit(event.slug, { ...base, organization: "Hidden Co", answers: { [size.id]: "M", [terms.id]: { accepted: "on", signature: "Q Guest" } } });
    const reg = await db.registration.findFirstOrThrow({ where: { eventId: event.id }, include: { participant: true } });
    expect(reg.answers).toEqual([
      { questionId: size.id, label: "T-shirt size", type: "SINGLE_CHOICE", value: "M" },
      { questionId: terms.id, label: "Code of conduct", type: "TERMS", value: { accepted: true, signature: "Q Guest" } },
    ]);
    // Details belong to this event's registration; a hidden field is not stored even if sent.
    expect(reg).toMatchObject({ name: "Q Guest", phone: "0300 1234567", organization: null });
    expect(reg.participant).toMatchObject({ phone: null, organization: null });
  });

  it("silently drops honeypot submissions and rate limits by address", async () => {
    const { event } = await liveEvent("Bots");
    await expect(submit(event.slug, { name: "Bot", email: email("bot"), honeypot: "http://spam.example" })).resolves.toMatchObject({ status: "IGNORED" });
    expect(await db.registration.count({ where: { eventId: event.id } })).toBe(0);

    const sameIp = `test-${run}-flood`;
    const codes: (string | null)[] = [];
    for (let i = 0; i < 11; i++) {
      codes.push(await errorCode(submitRegistration(event.slug, { name: `Flood ${i}`, email: email(`flood${i}`) }, { ip: sameIp })));
    }
    expect(codes.slice(0, 10).every((c) => c === null)).toBe(true);
    expect(codes[10]).toBe("RATE_LIMITED");
  }, 180_000);

  it("shows the registration state and visible tickets on the public event page", async () => {
    const { event, ticketId } = await liveEvent("Public");
    await createTicketType(host, event.id, { name: "Hidden", capacity: "5" }).then((t) =>
      db.ticketType.update({ where: { id: t.id }, data: { hiddenAt: new Date() } }),
    );
    const data = await getPublicEvent(event.slug);
    expect(data?.event.registration.state).toBe("OPEN");
    expect(data?.event.registration.tickets.map((t) => t.id)).toEqual([ticketId]);
    expect(data?.event.registration.showTicketNames).toBe(false);
  });
});
