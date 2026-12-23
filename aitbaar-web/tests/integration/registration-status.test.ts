import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db/client";
import { deleteAuditLogs } from "../helpers/cleanup";
import { AppError } from "@/lib/errors";
import type { Actor } from "@/lib/auth/access";
import { createEvent, getDashboardSummary, listEvents, transitionEvent, updateCertificateSettings } from "@/server/services/event.service";
import { importParticipants, listParticipants } from "@/server/services/participant.service";
import { getAttendance, markAttendance, openAttendance, setAttendanceManually } from "@/server/services/attendance.service";
import { checkCertificateEligibility, getEligibleEvents } from "@/server/services/certificate.service";
import { requestParticipantOtp } from "@/server/services/participant-access.service";
import { getEventStats } from "@/server/repositories/event.repository";
import type { RegistrationStatus } from "@/generated/prisma/client";

// Only GOING guests are registered: everything else (pending, waitlist, not going) is blocked everywhere.

const run = `rs${Date.now().toString(36)}`;
const email = (n: string) => `${n}.${run}@aitbaar-test.example`;
let n = 0;
const ip = () => `test-${run}-${n++}`;

const userIds: string[] = [];
const participantIds: string[] = [];
let host: Actor;
let eventId: string;
let token: string;
let ticketId: string;
let templateId: string;

async function expectCode(promise: Promise<unknown>, code: string) {
  const err = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(err, `expected AppError ${code}`).toBeInstanceOf(AppError);
  expect((err as AppError).code).toBe(code);
}

/** A guest with the given status, written directly (the form that produces these is tested elsewhere). */
async function guest(tag: string, status: RegistrationStatus) {
  const p = await db.participant.create({ data: { name: `Guest ${tag}`, email: email(tag) } });
  participantIds.push(p.id);
  await db.registration.create({
    data: {
      eventId,
      participantId: p.id,
      registrationId: `R-${tag}-${run}`,
      ticketTypeId: ticketId,
      name: p.name,
      status,
      source: "FORM",
      notGoingReason: status === "NOT_GOING" ? "DECLINED" : null,
    },
  });
  return p;
}

beforeAll(async () => {
  const u = await db.user.create({ data: { id: `${run}-host`, name: "Host", email: email("host"), role: "HOST", emailVerified: true } });
  userIds.push(u.id);
  host = { id: u.id, name: u.name, email: u.email, role: u.role };
  const t = await db.certificateTemplate.create({
    data: {
      name: `Template ${run}`,
      imageKey: `certificate-templates/${run}.png`,
      imageUrl: `/api/files/certificate-templates/${run}.png`,
      width: 900,
      height: 600,
      configuration: { version: 1, fields: [], qr: { enabled: false, x: 0, y: 0, size: 100 } },
      createdById: host.id,
    },
  });
  templateId = t.id;
});

afterAll(async () => {
  const events = await db.event.findMany({ where: { createdById: { in: userIds } }, select: { id: true } });
  const eventIds = events.map((e) => e.id);
  await deleteAuditLogs({ where: { OR: [{ userId: { in: userIds } }, { entityId: { in: eventIds } }] } }, { eventIds, participantIds });
  await db.certificate.deleteMany({ where: { eventId: { in: eventIds } } });
  await db.event.deleteMany({ where: { id: { in: eventIds } } });
  await db.participant.deleteMany({ where: { email: { endsWith: "@aitbaar-test.example" }, OR: [{ id: { in: participantIds } }, { email: { contains: run } }] } });
  await db.certificateTemplate.deleteMany({ where: { id: templateId } });
  await db.participantAccess.deleteMany({ where: { email: { contains: run } } });
  await db.throttle.deleteMany({ where: { key: { contains: run } } });
  await db.user.deleteMany({ where: { id: { in: userIds } } });
  await db.$disconnect();
});

describe("registration status: only GOING counts", () => {
  it("gives every new event one Standard ticket type", async () => {
    const event = await createEvent(host, { name: `Status ${run}`, date: "2026-12-30", location: "Lahore" });
    eventId = event.id;
    token = event.attendanceToken;
    const tickets = await db.ticketType.findMany({ where: { eventId } });
    expect(tickets).toHaveLength(1);
    expect(tickets[0].name).toBe("Standard");
    ticketId = tickets[0].id;
    await transitionEvent(host, eventId, "PUBLISHED");
    await updateCertificateSettings(host, eventId, { day: { enabled: true, templateId } });
  });

  it("imports guests as GOING on the default ticket", async () => {
    await importParticipants(host, eventId, `name,email\nIn Person,${email("going")}\n`);
    const reg = await db.registration.findFirst({ where: { eventId, participant: { email: email("going") } } });
    expect(reg?.status).toBe("GOING");
    expect(reg?.source).toBe("IMPORT");
    expect(reg?.ticketTypeId).toBe(ticketId);
    participantIds.push(reg!.participantId);
  });

  it("keeps pending, waitlisted and not-going guests out of check-in, attendance and certificates", async () => {
    const pending = await guest("pending", "PENDING");
    const waitlist = await guest("waitlist", "WAITLIST");
    const declined = await guest("declined", "NOT_GOING");
    await openAttendance(host, eventId);

    for (const p of [pending, waitlist, declined]) {
      await expectCode(markAttendance(token, p.email, { ip: ip() }), "NOT_REGISTERED");
      await expectCode(setAttendanceManually(host, eventId, p.id, true), "NOT_REGISTERED");
      // Even with an attendance row written directly, they are not eligible.
      const day = await db.eventDay.findFirstOrThrow({ where: { eventId } });
      await db.attendance.create({ data: { eventId, dayId: day.id, participantId: p.id } });
      const eligibility = await checkCertificateEligibility({ participantId: p.id, eventId });
      expect(eligibility).toMatchObject({ eligible: false, reason: "NOT_REGISTERED" });
      await db.attendance.deleteMany({ where: { eventId, participantId: p.id } });
    }

    // The GOING guest checks in normally.
    await expect(markAttendance(token, email("going"), { ip: ip() })).resolves.toMatchObject({ dayNumber: 1 });
  });

  it("counts only GOING guests in stats, lists and dashboards", async () => {
    const stats = await getEventStats(eventId);
    expect(stats.registered).toBe(1);
    expect(stats.pending).toBe(1);
    expect(stats.waitlist).toBe(1);
    expect(stats.present).toBe(1);
    expect(stats.absent).toBe(0);

    const list = await listParticipants(host, eventId);
    expect(list.items.map((i) => i.participant.email)).toEqual([email("going")]);

    const attendance = await getAttendance(host, eventId);
    expect(attendance.total).toBe(1);

    const events = await listEvents(host, {});
    expect(events.events.find((e) => e.id === eventId)?._count.registrations).toBe(1);

    const summary = await getDashboardSummary(host);
    expect(summary.participants).toBe(1);
  });

  it("lets pending and waitlisted guests sign in to the portal, but not declined ones", async () => {
    for (const tag of ["pending", "waitlist", "declined"]) {
      await requestParticipantOtp(email(tag), { ip: ip() });
    }
    const sent = await db.participantAccess.findMany({ where: { email: { contains: run } }, select: { email: true } });
    expect(sent.map((s) => s.email).sort()).toEqual([email("pending"), email("waitlist")].sort());
  });

  it("shows pending and waitlisted events in the portal without certificates, and hides not-going ones", async () => {
    const byEmail = async (tag: string) => (await db.participant.findUniqueOrThrow({ where: { email: email(tag) } })).id;
    const pending = await getEligibleEvents(await byEmail("pending"));
    expect(pending.find((e) => e.eventId === eventId)).toMatchObject({ registrationStatus: "PENDING", days: [], completion: null });
    const declined = await getEligibleEvents(await byEmail("declined"));
    expect(declined.find((e) => e.eventId === eventId)).toBeUndefined();
    const going = await getEligibleEvents(await byEmail("going"));
    const mine = going.find((e) => e.eventId === eventId);
    expect(mine?.registrationStatus).toBe("GOING");
    expect(mine?.days[0]?.state).toBe("AVAILABLE");
    // Checked in, so they can no longer cancel.
    expect(mine?.canCancel).toBe(false);
  });

  it("deletes an event together with its tickets and registrations", async () => {
    const extra = await createEvent(host, { name: `Delete ${run}`, date: "2026-12-30" });
    await importParticipants(host, extra.id, `name,email\nX,${email("deleteme")}\n`);
    await db.event.delete({ where: { id: extra.id } });
    expect(await db.ticketType.count({ where: { eventId: extra.id } })).toBe(0);
    expect(await db.registration.count({ where: { eventId: extra.id } })).toBe(0);
  });
});
