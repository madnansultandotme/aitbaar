/**
 * Regression tests for the security audit fixes (security-audit/04-vulnerability-findings.md).
 * Runs against the database like the other integration tests and removes only its own rows.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db/client";
import { AppError } from "@/lib/errors";
import type { Actor } from "@/lib/auth/access";
import { currentLiveCode } from "@/lib/security/checkin-code";
import { createEvent, transitionEvent } from "@/server/services/event.service";
import { importParticipants, updateGuestDetails, exportParticipantsCsv } from "@/server/services/participant.service";
import { markAttendance, openAttendance, setCheckInLiveCode } from "@/server/services/attendance.service";
import { updateRegistrationSettings } from "@/server/services/registration-settings.service";
import { confirmRegistration, getRegistrationIntent, requestRegistration } from "@/server/services/registration.service";
import { requestParticipantOtp } from "@/server/services/participant-access.service";
import { checkCertificateEligibility } from "@/server/services/certificate.service";
import { listAuditLogs } from "@/server/services/audit.service";
import { deleteAuditLogs } from "../helpers/cleanup";

const run = `sec${Date.now().toString(36)}`;
const email = (n: string) => `${n}.${run}@aitbaar-test.example`;
let n = 0;
const ip = () => `test-${run}-${n++}`;
const userIds: string[] = [];
let host: Actor;
let other: Actor;

async function errorCode(promise: Promise<unknown>) {
  const err = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  return err instanceof AppError ? err.code : err ? `OTHER:${String(err)}` : null;
}

const settings = { enabled: true, capacity: "", waitlistEnabled: false, allowGuestCancel: true, fields: { phone: "OPTIONAL", organization: "OPTIONAL", role: "OPTIONAL" } };

async function makeHost(tag: string): Promise<Actor> {
  const u = await db.user.create({ data: { id: `${run}-${tag}`, name: `Host ${tag}`, email: email(tag), role: "HOST", emailVerified: true } });
  userIds.push(u.id);
  return { id: u.id, name: u.name, email: u.email, role: u.role };
}

async function liveEvent(actor: Actor, name: string) {
  const event = await createEvent(actor, { name: `${name} ${run}`, date: "2026-12-30" });
  await transitionEvent(actor, event.id, "PUBLISHED");
  await updateRegistrationSettings(actor, event.id, settings);
  return event;
}

/** Captures the confirmation email the registration request would send. */
function captureMail() {
  const spy = vi.spyOn(console, "info").mockImplementation(() => undefined);
  return {
    token: () => /token=([A-Za-z0-9]{40})/.exec(spy.mock.calls.map((c) => String(c[0])).join("\n"))?.[1],
    restore: () => spy.mockRestore(),
  };
}

beforeAll(async () => {
  host = await makeHost("host");
  other = await makeHost("other");
});

afterAll(async () => {
  const events = await db.event.findMany({ where: { createdById: { in: userIds } }, select: { id: true } });
  const eventIds = events.map((e) => e.id);
  const regs = await db.registration.findMany({ where: { eventId: { in: eventIds } }, select: { id: true, participantId: true } });
  await deleteAuditLogs(
    { where: { OR: [{ userId: { in: userIds } }, { entityId: { in: [...eventIds, ...regs.map((r) => r.id)] } }] } },
    { eventIds, participantIds: regs.map((r) => r.participantId) },
  );
  await db.registrationIntent.deleteMany({ where: { email: { contains: run } } });
  await db.event.deleteMany({ where: { id: { in: eventIds } } });
  await db.participantAccess.deleteMany({ where: { email: { contains: run } } });
  await db.participant.deleteMany({ where: { email: { endsWith: "@aitbaar-test.example", contains: run } } });
  await db.throttle.deleteMany({ where: { key: { contains: run } } });
  await db.user.deleteMany({ where: { id: { in: userIds } } });
  await db.$disconnect();
});

describe("F-08: public registration needs the email link", () => {
  it("writes nothing until the link is used, then registers once", async () => {
    const event = await liveEvent(host, "Confirm");
    const mail = captureMail();
    let token: string | undefined;
    try {
      const result = await requestRegistration(event.slug, { name: "Confirmed Guest", email: email("confirm") }, { ip: ip() });
      expect(result).toEqual({ submitted: true, status: "CONFIRMATION_SENT" });
      token = mail.token();
    } finally {
      mail.restore();
    }
    expect(token).toBeDefined();
    expect(await db.registration.count({ where: { eventId: event.id } })).toBe(0);
    expect(await getRegistrationIntent(token!)).toMatchObject({ email: email("confirm") });

    const done = await confirmRegistration(token!, { ip: ip() });
    expect(done).toMatchObject({ status: "GOING" });
    const reg = await db.registration.findFirstOrThrow({ where: { eventId: event.id } });
    expect(reg.name).toBe("Confirmed Guest");
    // Single use.
    expect(await errorCode(confirmRegistration(token!, { ip: ip() }))).toBe("NOT_FOUND");
    expect(await getRegistrationIntent(token!)).toBeNull();
  });

  it("answers the same for new, already registered and declined addresses", async () => {
    const event = await liveEvent(host, "Same answer");
    await importParticipants(host, event.id, `name,email\nKnown,${email("known")}\nDeclined,${email("declined")}\n`);
    await db.registration.updateMany({
      where: { eventId: event.id, participant: { email: email("declined") } },
      data: { status: "NOT_GOING", notGoingReason: "DECLINED" },
    });
    const mail = captureMail();
    try {
      const answers = await Promise.all(
        ["fresh", "known", "declined"].map((t) => requestRegistration(event.slug, { name: "Someone", email: email(t) }, { ip: ip() })),
      );
      expect(new Set(answers.map((a) => JSON.stringify(a))).size).toBe(1);
    } finally {
      mail.restore();
    }
  });

  it("runs the lookup and email after the answer when deferred (no timing difference)", async () => {
    const event = await liveEvent(host, "Deferred");
    const tasks: (() => Promise<void>)[] = [];
    await requestRegistration(event.slug, { name: "Later", email: email("later") }, { ip: ip(), defer: (t) => tasks.push(t) });
    expect(tasks).toHaveLength(1);
    expect(await db.registrationIntent.count({ where: { email: email("later") } })).toBe(0);
    const mail = captureMail();
    try {
      await tasks[0]();
    } finally {
      mail.restore();
    }
    expect(await db.registrationIntent.count({ where: { email: email("later") } })).toBe(1);
  });
});

describe("F-07: OTP requests take the same path for any email", () => {
  it("defers all work for known and unknown emails alike", async () => {
    const event = await liveEvent(host, "Otp");
    await importParticipants(host, event.id, `name,email\nGuest,${email("otp")}\n`);
    const tasks: (() => Promise<void>)[] = [];
    const defer = (t: () => Promise<void>) => tasks.push(t);
    const known = await requestParticipantOtp(email("otp"), { ip: ip(), defer });
    const unknown = await requestParticipantOtp(email("nobody"), { ip: ip(), defer });
    expect(known).toEqual(unknown);
    expect(tasks).toHaveLength(2);
    expect(await db.participantAccess.count({ where: { email: email("otp") } })).toBe(0);
  });
});

describe("F-01 / F-02: guest details are per organizer", () => {
  it("lets an organizer correct their own guest, and nobody else's", async () => {
    const event = await liveEvent(host, "Details");
    await importParticipants(host, event.id, `name,email\nWrong Name,${email("fixme")}\n`);
    const reg = await db.registration.findFirstOrThrow({ where: { eventId: event.id } });
    expect(await errorCode(updateGuestDetails(other, event.id, reg.id, { name: "Hijack" }))).toBe("NOT_FOUND");
    const theirs = await liveEvent(other, "Theirs");
    expect(await errorCode(updateGuestDetails(other, theirs.id, reg.id, { name: "Hijack" }))).toBe("NOT_FOUND");
    await updateGuestDetails(host, event.id, reg.id, { name: "Right Name", organization: "Acme" });
    expect(await db.registration.findUniqueOrThrow({ where: { id: reg.id } })).toMatchObject({ name: "Right Name", organization: "Acme" });
    expect(await errorCode(updateGuestDetails(host, event.id, reg.id, { name: "" }))).toBe("INVALID_INPUT");
  });

  it("neutralises formulas in every exported cell, including email (F-14)", async () => {
    const event = await liveEvent(host, "Csv");
    await importParticipants(host, event.id, `name,email\nFormula,=1+1@${run}.aitbaar-test.example\n`);
    const csv = await exportParticipantsCsv(host, event.id);
    expect(csv).toContain(`'=1+1@${run}.aitbaar-test.example`);
    await db.participant.deleteMany({ where: { email: `=1+1@${run}.aitbaar-test.example` } }).catch(() => undefined);
  });
});

describe("F-05: live check-in code", () => {
  it("refuses a plain link when the live code is required, and accepts the current code", async () => {
    const event = await liveEvent(host, "Live");
    await importParticipants(host, event.id, `name,email\nOne,${email("live1")}\nTwo,${email("live2")}\n`);
    await openAttendance(host, event.id);
    await setCheckInLiveCode(host, event.id, true);
    expect(await errorCode(markAttendance(event.attendanceToken, email("live1"), { ip: ip() }))).toBe("ATTENDANCE_CODE_EXPIRED");
    expect(await errorCode(markAttendance(event.attendanceToken, email("live1"), { ip: ip(), liveCode: "AAAAAAAAAA" }))).toBe("ATTENDANCE_CODE_EXPIRED");
    const { code } = currentLiveCode(event.attendanceToken);
    await markAttendance(event.attendanceToken, email("live1"), { ip: ip(), liveCode: code });
    // Self check-ins are audited (F-12).
    expect(await db.auditLog.count({ where: { action: "ATTENDANCE_SELF_CHECKED_IN", metadata: { path: ["eventId"], equals: event.id } } })).toBe(1);
    await setCheckInLiveCode(host, event.id, false);
    await markAttendance(event.attendanceToken, email("live2"), { ip: ip() });
    expect(await errorCode(setCheckInLiveCode(other, event.id, true))).toBe("NOT_FOUND");
  });
});

describe("F-15: suspended organizers issue no new certificates", () => {
  it("makes their attendees ineligible", async () => {
    const sus = await makeHost("suspended");
    const event = await liveEvent(sus, "Suspended");
    await importParticipants(sus, event.id, `name,email\nAttendee,${email("att")}\n`);
    const reg = await db.registration.findFirstOrThrow({ where: { eventId: event.id } });
    await db.user.update({ where: { id: sus.id }, data: { suspendedAt: new Date() } });
    expect(await checkCertificateEligibility({ participantId: reg.participantId, eventId: event.id })).toEqual({
      eligible: false,
      reason: "ORGANIZER_SUSPENDED",
    });
  });
});

describe("F-12 / F-21: the audit log", () => {
  it("cannot be read by organizers", async () => {
    expect(await errorCode(listAuditLogs(host, { page: 1 }))).toBe("FORBIDDEN");
  });

  it("rejects updates and deletes in the database", async () => {
    const row = await db.auditLog.create({ data: { userId: host.id, action: "EVENT_UPDATED", entityType: "Test", entityId: run } });
    await expect(db.auditLog.update({ where: { id: row.id }, data: { entityId: "tampered" } })).rejects.toThrow();
    await expect(db.auditLog.delete({ where: { id: row.id } })).rejects.toThrow();
    expect(await db.auditLog.findUnique({ where: { id: row.id } })).toMatchObject({ entityId: run });
    // Deleting a user still clears the reference (ON DELETE SET NULL is allowed).
    const temp = await makeHost("audit-user");
    const own = await db.auditLog.create({ data: { userId: temp.id, action: "EVENT_UPDATED", entityType: "Test", entityId: `${run}-2` } });
    await db.user.delete({ where: { id: temp.id } });
    userIds.splice(userIds.indexOf(temp.id), 1);
    expect((await db.auditLog.findUniqueOrThrow({ where: { id: own.id } })).userId).toBeNull();
    await deleteAuditLogs({ where: { id: { in: [row.id, own.id] } } });
  });
});
