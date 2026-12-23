import Papa from "papaparse";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db/client";
import { deleteAuditLogs } from "../helpers/cleanup";
import { AppError } from "@/lib/errors";
import type { Actor } from "@/lib/auth/access";
import { createEvent, transitionEvent, updateEvent } from "@/server/services/event.service";
import { exportParticipantsCsv, listParticipants, previewParticipantImport } from "@/server/services/participant.service";
import { markAttendance, openAttendance } from "@/server/services/attendance.service";
import { getEligibleEvents } from "@/server/services/certificate.service";
import { requestParticipantOtp } from "@/server/services/participant-access.service";
import { addQuestion, createTicketType, deleteQuestion, updateRegistrationSettings } from "@/server/services/registration-settings.service";
import {
  approveAllPending,
  cancelRegistration,
  changeRegistrationStatus,
  getPublicRegistration,
  submitRegistration,
  type SubmitInput,
} from "@/server/services/registration.service";

const run = `rman${Date.now().toString(36)}`;
const email = (n: string) => `${n}.${run}@aitbaar-test.example`;
let n = 0;
const ip = () => `test-${run}-${n++}`;
const userIds: string[] = [];
let host: Actor;
let other: Actor;

async function expectCode(promise: Promise<unknown>, code: string) {
  const err = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(err, `expected AppError ${code}`).toBeInstanceOf(AppError);
  expect((err as AppError).code).toBe(code);
}

const settings = (capacity = "", waitlist = false, allowGuestCancel = true) => ({
  enabled: true,
  capacity,
  waitlistEnabled: waitlist,
  allowGuestCancel,
  fields: { phone: "OPTIONAL", organization: "OPTIONAL", role: "OPTIONAL" },
});

async function liveEvent(name: string, s = settings()) {
  const event = await createEvent(host, { name: `${name} ${run}`, date: "2026-12-30" });
  await transitionEvent(host, event.id, "PUBLISHED");
  await updateRegistrationSettings(host, event.id, s);
  const ticket = await db.ticketType.findFirstOrThrow({ where: { eventId: event.id } });
  return { event, ticketId: ticket.id };
}

const submit = (slug: string, input: SubmitInput) => submitRegistration(slug, input, { ip: ip() });
const regOf = (eventId: string, tag: string) => db.registration.findFirstOrThrow({ where: { eventId, participant: { email: email(tag) } } });

beforeAll(async () => {
  for (const name of ["host", "other"]) {
    const u = await db.user.create({ data: { id: `${run}-${name}`, name, email: email(name), role: "HOST", emailVerified: true } });
    userIds.push(u.id);
  }
  const [h, o] = await db.user.findMany({ where: { id: { in: userIds } }, orderBy: { name: "asc" } });
  host = { id: h.id, name: h.name, email: h.email, role: h.role };
  other = { id: o.id, name: o.name, email: o.email, role: o.role };
});

afterAll(async () => {
  const events = await db.event.findMany({ where: { createdById: { in: userIds } }, select: { id: true } });
  const eventIds = events.map((e) => e.id);
  const regs = await db.registration.findMany({ where: { eventId: { in: eventIds } }, select: { id: true, participantId: true } });
  const tickets = await db.ticketType.findMany({ where: { eventId: { in: eventIds } }, select: { id: true } });
  await deleteAuditLogs({
    where: { OR: [{ userId: { in: userIds } }, { entityId: { in: [...eventIds, ...regs.map((r) => r.id), ...tickets.map((t) => t.id)] } }] },
  }, { eventIds, participantIds: regs.map((r) => r.participantId) });
  await db.certificate.deleteMany({ where: { eventId: { in: eventIds } } });
  await db.event.deleteMany({ where: { id: { in: eventIds } } });
  await db.participant.deleteMany({ where: { email: { endsWith: "@aitbaar-test.example", contains: run } } });
  await db.participantAccess.deleteMany({ where: { email: { contains: run } } });
  await db.throttle.deleteMany({ where: { key: { contains: run } } });
  await db.user.deleteMany({ where: { id: { in: userIds } } });
  await db.$disconnect();
});

describe("organizer decisions", () => {
  it("approves up to event and ticket capacity, and records declines", async () => {
    const { event } = await liveEvent("Decide", settings("3"));
    const approval = await createTicketType(host, event.id, { name: "Approval", requireApproval: true, capacity: "2" });
    for (const tag of ["p1", "p2", "p3"]) await submit(event.slug, { name: tag, email: email(tag), ticketTypeId: approval.id });

    await changeRegistrationStatus(host, event.id, (await regOf(event.id, "p1")).id, "GOING");
    await changeRegistrationStatus(host, event.id, (await regOf(event.id, "p2")).id, "GOING");
    // The ticket holds 2.
    await expectCode(changeRegistrationStatus(host, event.id, (await regOf(event.id, "p3")).id, "GOING"), "CONFLICT");

    await changeRegistrationStatus(host, event.id, (await regOf(event.id, "p3")).id, "NOT_GOING", "DECLINED");
    const declined = await regOf(event.id, "p3");
    expect(declined).toMatchObject({ status: "NOT_GOING", notGoingReason: "DECLINED", decidedById: host.id });
    const log = await db.auditLog.findFirstOrThrow({ where: { action: "REGISTRATION_STATUS_CHANGED", entityId: declined.id } });
    expect(log.metadata).toMatchObject({ from: "PENDING", to: "NOT_GOING", reason: "DECLINED" });

    // Event capacity 3: one more standard guest fits, then nobody else can be moved to GOING.
    const std = await db.ticketType.findFirstOrThrow({ where: { eventId: event.id, name: "Standard" } });
    await submit(event.slug, { name: "s1", email: email("s1"), ticketTypeId: std.id });
    await changeRegistrationStatus(host, event.id, declined.id, "WAITLIST");
    await expectCode(changeRegistrationStatus(host, event.id, declined.id, "GOING"), "CONFLICT");
  });

  it("approves all pending only while seats remain, oldest first", async () => {
    const { event } = await liveEvent("Bulk", settings("2"));
    const t = await createTicketType(host, event.id, { name: "Review", requireApproval: true });
    for (const tag of ["b1", "b2", "b3", "b4"]) await submit(event.slug, { name: tag, email: email(tag), ticketTypeId: t.id });
    await expect(approveAllPending(host, event.id)).resolves.toEqual({ approved: 2, remaining: 2 });
    const going = await db.registration.findMany({ where: { eventId: event.id, status: "GOING" }, include: { participant: true } });
    expect(going.map((g) => g.participant.email).sort()).toEqual([email("b1"), email("b2")].sort());
  });

  it("keeps guests with certificates on GOING", async () => {
    const { event } = await liveEvent("Certified");
    await submit(event.slug, { name: "c1", email: email("c1") });
    const reg = await regOf(event.id, "c1");
    const template = await db.certificateTemplate.create({
      data: { name: `T ${run}`, imageKey: `k/${run}`, imageUrl: "/x", width: 900, height: 600, configuration: {}, createdById: host.id },
    });
    await db.certificate.create({
      data: {
        certificateId: `CERT-T-${run}`,
        eventId: event.id,
        participantId: reg.participantId,
        templateId: template.id,
        scope: "EVENT",
        certificateType: "COMPLETION",
        participantName: "Test Guest",
        fileKey: "k",
        fileUrl: "/k",
      },
    });
    await expectCode(changeRegistrationStatus(host, event.id, reg.id, "NOT_GOING"), "CONFLICT");
    await db.certificate.deleteMany({ where: { eventId: event.id } });
    await db.certificateTemplate.delete({ where: { id: template.id } });
  });

  it("is limited to the event's organizer", async () => {
    const { event } = await liveEvent("Private");
    await submit(event.slug, { name: "x1", email: email("x1") });
    const reg = await regOf(event.id, "x1");
    await expectCode(changeRegistrationStatus(other, event.id, reg.id, "NOT_GOING"), "NOT_FOUND");
    await expectCode(approveAllPending(other, event.id), "NOT_FOUND");
    // A registration id from one event cannot be changed through another event the organizer owns.
    const mine = await liveEvent("Mine");
    await expectCode(changeRegistrationStatus(host, mine.event.id, reg.id, "NOT_GOING"), "NOT_FOUND");
  });
});

describe("guest list, export and import preview", () => {
  it("counts tabs, filters by ticket and exports answers", async () => {
    const { event, ticketId } = await liveEvent("List");
    const vip = await createTicketType(host, event.id, { name: "VIP", requireApproval: true });
    const size = await addQuestion(host, event.id, { type: "MULTI_CHOICE", label: "Topics", config: { options: ["AI", "Web"] } });
    const gone = await addQuestion(host, event.id, { type: "SHORT_TEXT", label: "=Old question", config: {} });
    await submit(event.slug, { name: "=Formula", email: email("l1"), ticketTypeId: ticketId, answers: { [size.id]: ["Web", "AI"], [gone.id]: "kept" } });
    await submit(event.slug, { name: "Lina", email: email("l2"), ticketTypeId: vip.id });
    await submit(event.slug, { name: "Omar", email: email("l3"), ticketTypeId: ticketId });
    await openAttendance(host, event.id);
    await markAttendance(event.attendanceToken, email("l3"), { ip: ip() });

    const going = await listParticipants(host, event.id);
    expect(going.counts).toEqual({ going: 2, pending: 1, waitlist: 0, not_going: 0, checked_in: 1, not_checked_in: 1 });
    expect(going.multipleTickets).toBe(true);
    expect((await listParticipants(host, event.id, { tab: "pending" })).items.map((i) => i.name)).toEqual(["Lina"]);
    expect((await listParticipants(host, event.id, { tab: "checked_in" })).items.map((i) => i.name)).toEqual(["Omar"]);
    expect((await listParticipants(host, event.id, { tab: "all", ticketTypeId: vip.id })).total).toBe(1);
    expect((await listParticipants(host, event.id, { tab: "all", q: "aitbaar-test.example" })).total).toBe(3);
    expect((await listParticipants(host, event.id, { tab: "all", sort: "checkin" })).items[0].name).toBe("Omar");
    const withAnswers = (await listParticipants(host, event.id, { q: email("l1") })).items[0];
    expect(withAnswers.answers.map((a) => a.label)).toEqual(["Topics", "=Old question"]);

    await deleteQuestion(host, event.id, gone.id);
    const csv = await exportParticipantsCsv(host, event.id);
    const [header, ...rows] = Papa.parse<string[]>(csv.trim()).data;
    expect(header.slice(6, 12)).toEqual(["ticket_type", "status", "not_going_reason", "source", "registered_at", "checked_in"]);
    expect(header.at(-1)).toBe("Topics");
    expect(header).not.toContain("'=Old question");
    expect(rows).toHaveLength(3);
    const first = rows.find((r) => r[2] === email("l1"))!;
    expect(first[1]).toBe("'=Formula");
    expect(first.at(-1)).toBe("AI; Web");
    expect(rows.find((r) => r[2] === email("l2"))![7]).toBe("PENDING");

    const filtered = Papa.parse<string[]>((await exportParticipantsCsv(host, event.id, { tab: "pending" })).trim()).data;
    expect(filtered).toHaveLength(2);
    // Still visible on the guest after the question was deleted.
    expect((await listParticipants(host, event.id, { q: email("l1") })).items[0].answers).toHaveLength(2);
  });

  it("exports per-day columns for multi-day events", async () => {
    const { event } = await liveEvent("Multi");
    await updateEvent(host, event.id, {
      name: event.name,
      days: [{ id: event.days[0].id, date: "2026-12-30" }, { date: "2026-12-31" }],
    });
    await submit(event.slug, { name: "m1", email: email("m1") });
    const header = (await exportParticipantsCsv(host, event.id)).split(/\r?\n/)[0];
    expect(header).toContain("day_1,day_1_checked_in_at,day_2,day_2_checked_in_at,days_attended,total_days");
  });

  it("flags pending and waitlisted guests in the import preview", async () => {
    const { event } = await liveEvent("Preview", settings("1", true));
    const t = await createTicketType(host, event.id, { name: "Review", requireApproval: true });
    await submit(event.slug, { name: "pp", email: email("pp"), ticketTypeId: t.id });
    const std = await db.ticketType.findFirstOrThrow({ where: { eventId: event.id, name: "Standard" } });
    await submit(event.slug, { name: "gg", email: email("gg"), ticketTypeId: std.id });
    await submit(event.slug, { name: "ww", email: email("ww"), ticketTypeId: std.id });
    const preview = await previewParticipantImport(host, event.id, `name,email\nP,${email("pp")}\nW,${email("ww")}\nG,${email("gg")}\n`);
    expect(preview.rows.map((r) => r.errors[0])).toEqual([
      "Already registered as Pending: approve them on the Participants tab",
      "Already registered on the Waitlist: approve them on the Participants tab",
      "Already registered for this event",
    ]);
  });
});

describe("guest cancelling from the portal", () => {
  it("cancels before check-in, frees the seat, and lets the guest register again", async () => {
    const { event } = await liveEvent("Cancel", settings("1"));
    await submit(event.slug, { name: "k1", email: email("k1") });
    expect((await getPublicRegistration(event.id)).state).toBe("FULL");
    const reg = await regOf(event.id, "k1");
    const before = (await getEligibleEvents(reg.participantId)).find((e) => e.eventId === event.id);
    expect(before?.canCancel).toBe(true);

    await cancelRegistration(reg.participantId, event.id);
    expect(await regOf(event.id, "k1")).toMatchObject({ status: "NOT_GOING", notGoingReason: "CANCELLED" });
    expect(await db.auditLog.count({ where: { action: "REGISTRATION_CANCELLED", entityId: reg.id } })).toBe(1);
    expect((await getEligibleEvents(reg.participantId)).find((e) => e.eventId === event.id)).toBeUndefined();
    expect((await getPublicRegistration(event.id)).state).toBe("OPEN");
    await expect(submit(event.slug, { name: "k1", email: email("k1") })).resolves.toMatchObject({ status: "GOING" });
  });

  it("blocks cancelling after check-in or when the organizer turned it off", async () => {
    const { event } = await liveEvent("No cancel");
    await submit(event.slug, { name: "k2", email: email("k2") });
    await submit(event.slug, { name: "k3", email: email("k3") });
    await openAttendance(host, event.id);
    await markAttendance(event.attendanceToken, email("k2"), { ip: ip() });
    const k2 = await regOf(event.id, "k2");
    expect((await getEligibleEvents(k2.participantId)).find((e) => e.eventId === event.id)?.canCancel).toBe(false);
    await expectCode(cancelRegistration(k2.participantId, event.id), "CONFLICT");

    await updateRegistrationSettings(host, event.id, settings("", false, false));
    const k3 = await regOf(event.id, "k3");
    await expectCode(cancelRegistration(k3.participantId, event.id), "CONFLICT");
  });

  it("lets pending guests sign in to see their status", async () => {
    const { event } = await liveEvent("Pending portal");
    const t = await createTicketType(host, event.id, { name: "Review", requireApproval: true });
    await submit(event.slug, { name: "pg", email: email("pg"), ticketTypeId: t.id });
    await requestParticipantOtp(email("pg"), { ip: ip() });
    expect(await db.participantAccess.count({ where: { email: email("pg") } })).toBe(1);
    const reg = await regOf(event.id, "pg");
    const mine = (await getEligibleEvents(reg.participantId)).find((e) => e.eventId === event.id);
    expect(mine).toMatchObject({ registrationStatus: "PENDING", ticketName: "Review", canCancel: true, days: [] });
  });
});
