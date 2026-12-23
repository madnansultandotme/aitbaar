import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db/client";
import { deleteAuditLogs } from "../helpers/cleanup";
import { AppError } from "@/lib/errors";
import type { Actor } from "@/lib/auth/access";
import { createEvent, getEvent, transitionEvent, updateEvent } from "@/server/services/event.service";
import { formatDateOnly } from "@/lib/events/schedule";
import { defaultTicketTypeId } from "@/server/repositories/ticket.repository";

const run = `ed${Date.now().toString(36)}`;
const userIds: string[] = [];
let host: Actor;
let other: Actor;
let templateId: string;
const participantIds: string[] = [];

async function makeUser(name: string): Promise<Actor> {
  const u = await db.user.create({
    data: { id: `${run}-${name}`, name: `${name} ${run}`, email: `${name}.${run}@aitbaar-test.example`, role: "HOST", emailVerified: true },
  });
  userIds.push(u.id);
  return { id: u.id, name: u.name, email: u.email, role: u.role };
}

async function code(p: Promise<unknown>) {
  return p.then(
    () => null,
    (e: unknown) => (e instanceof AppError ? e.code : `OTHER:${String(e)}`),
  );
}

const ymd = (d: Date) => formatDateOnly(d);
const daysOf = async (eventId: string) => db.eventDay.findMany({ where: { eventId }, orderBy: { dayNumber: "asc" } });

/** A participant registered for the event, checked in on one day (written directly: check-in logic is tested elsewhere). */
async function attend(eventId: string, dayId: string, tag: string) {
  const p = await db.participant.create({ data: { name: `P ${tag}`, email: `${tag}.${run}@aitbaar-test.example` } });
  participantIds.push(p.id);
  const ticketTypeId = await defaultTicketTypeId(eventId);
  await db.registration.create({ data: { eventId, participantId: p.id, registrationId: `R-${tag}-${run}`, ticketTypeId, name: p.name } });
  await db.attendance.create({ data: { eventId, dayId, participantId: p.id } });
  return p;
}

beforeAll(async () => {
  host = await makeUser("host");
  other = await makeUser("other");
  const t = await db.certificateTemplate.create({
    data: {
      name: `Template ${run}`,
      imageKey: `certificate-templates/${run}.png`,
      imageUrl: `/api/files/certificate-templates/${run}.png`,
      width: 900,
      height: 640,
      configuration: {},
      createdById: host.id,
    },
  });
  templateId = t.id;
});

afterAll(async () => {
  const events = await db.event.findMany({ where: { createdById: { in: userIds } }, select: { id: true } });
  const ids = events.map((e) => e.id);
  await deleteAuditLogs({ where: { OR: [{ userId: { in: userIds } }, { entityId: { in: ids } }] } }, { eventIds: ids, participantIds });
  await db.certificate.deleteMany({ where: { eventId: { in: ids } } });
  await db.event.deleteMany({ where: { id: { in: ids } } }); // cascades days, registrations and attendance
  await db.participant.deleteMany({ where: { id: { in: participantIds } } });
  await db.certificateTemplate.deleteMany({ where: { createdById: { in: userIds } } });
  await db.user.deleteMany({ where: { id: { in: userIds } } });
  await db.$disconnect();
});

describe("creating events with a schedule", () => {
  it("a single date (the shorthand) becomes a one-day event", async () => {
    const e = await createEvent(host, { name: `Single ${run}`, date: "2026-10-24", startTime: "09:00", endTime: "17:00", certificateCode: "SNG" });
    expect(e.days).toHaveLength(1);
    expect(e.days[0]).toMatchObject({ dayNumber: 1, startTime: "09:00", endTime: "17:00", attendanceStatus: "CLOSED", attendanceToken: null });
    expect(ymd(e.days[0].date)).toBe("2026-10-24");
    expect(ymd(e.date)).toBe("2026-10-24");
    expect(e).toMatchObject({ startTime: "09:00", endTime: "17:00", checkInMode: "EVENT_LINK", attendanceStatus: "CLOSED", status: "DRAFT" });
    expect(e.attendanceToken).toMatch(/^[A-Za-z0-9]{10}$/);
  });

  it("an explicit three-day schedule is ordered by date and numbered from 1, whatever order it was entered in", async () => {
    const e = await createEvent(host, {
      name: `Triple ${run}`,
      certificateCode: "TRP",
      days: [
        { date: "2026-10-26", label: "Demos" },
        { date: "2026-10-24", label: "Workshops", startTime: "09:30", endTime: "16:00" },
        { date: "2026-10-25" },
      ],
    });
    expect(e.days.map((d) => [d.dayNumber, ymd(d.date), d.label])).toEqual([
      [1, "2026-10-24", "Workshops"],
      [2, "2026-10-25", null],
      [3, "2026-10-26", "Demos"],
    ]);
    // The event mirrors its first day.
    expect(ymd(e.date)).toBe("2026-10-24");
    expect(e).toMatchObject({ startTime: "09:30", endTime: "16:00" });
    const audit = await db.auditLog.findFirstOrThrow({ where: { action: "EVENT_CREATED", entityId: e.id } });
    expect(audit.metadata).toMatchObject({ days: 3, checkInMode: "EVENT_LINK" });
  });

  it("whole-event link mode gives days no private links of their own", async () => {
    const e = await createEvent(host, { name: `Eventlink ${run}`, certificateCode: "ELK", days: [{ date: "2026-11-01" }, { date: "2026-11-02" }] });
    expect(e.checkInMode).toBe("EVENT_LINK");
    expect(e.days.every((d) => d.attendanceToken === null)).toBe(true);
  });

  it("per-day link mode gives every day its own random private link", async () => {
    const e = await createEvent(host, {
      name: `Daylinks ${run}`,
      certificateCode: "DLK",
      checkInMode: "DAY_LINKS",
      days: [{ date: "2026-11-01" }, { date: "2026-11-02" }, { date: "2026-11-03" }],
    });
    expect(e.checkInMode).toBe("DAY_LINKS");
    const tokens = e.days.map((d) => d.attendanceToken);
    expect(tokens.every((t) => t && /^[A-Za-z0-9]{10}$/.test(t))).toBe(true);
    expect(new Set([...tokens, e.attendanceToken]).size).toBe(4); // all different, including the event link
  });

  it("rejects bad schedules with a readable message and creates nothing", async () => {
    const bad = async (patch: object, label: string) => {
      const name = `Bad ${label} ${run}`;
      expect(await code(createEvent(host, { name, ...patch })), label).toBe("INVALID_INPUT");
      expect(await db.event.count({ where: { name } }), `${label}: nothing created`).toBe(0);
    };
    await bad({}, "no date at all");
    await bad({ days: [] }, "empty schedule");
    await bad({ days: [{ date: "2026-02-30" }] }, "impossible date");
    await bad({ days: [{ date: "not-a-date" }] }, "bad date");
    await bad({ days: [{ date: "2026-10-24" }, { date: "2026-10-24" }] }, "duplicate dates");
    await bad({ days: [{ date: "2026-10-24", startTime: "10:00", endTime: "09:00" }] }, "end before start");
    await bad({ days: [{ date: "2026-10-24", startTime: "9am" }] }, "bad time");
    await bad({ days: Array.from({ length: 32 }, (_, i) => ({ date: formatDateOnly(new Date(Date.UTC(2026, 0, 1 + i))) })) }, "32 days");
    await bad({ days: [{ date: "2026-10-24", label: "x".repeat(61) }] }, "long label");
    await bad({ date: "2026-10-24", checkInMode: "SOMETHING_ELSE" }, "unknown link mode");
  });

  it("accepts the maximum of 31 days", async () => {
    const days = Array.from({ length: 31 }, (_, i) => ({ date: formatDateOnly(new Date(Date.UTC(2027, 0, 1 + i))) }));
    const e = await createEvent(host, { name: `Month ${run}`, certificateCode: "MTH", days });
    expect(e.days).toHaveLength(31);
    expect(e.days[30].dayNumber).toBe(31);
  });
});

describe("editing a schedule", () => {
  let eventId: string;
  let ids: string[];

  it("setup: a three-day event", async () => {
    const e = await createEvent(host, { name: `Edit ${run}`, certificateCode: "EDT", days: [{ date: "2026-12-01" }, { date: "2026-12-02" }, { date: "2026-12-03" }] });
    eventId = e.id;
    ids = e.days.map((d) => d.id);
  });

  it("other organizers cannot edit it", async () => {
    expect(await code(updateEvent(other, eventId, { name: "Hijack", days: [{ date: "2026-12-01" }] }))).toBe("NOT_FOUND");
    expect((await getEvent(host, eventId)).name).toBe(`Edit ${run}`);
  });

  it("changing a day keeps its identity", async () => {
    const e = await getEvent(host, eventId);
    const updated = await updateEvent(host, eventId, {
      name: `Edit ${run}`,
      days: e.days.map((d, i) => ({ id: d.id, date: ymd(d.date), label: i === 1 ? "Keynotes" : null, startTime: i === 1 ? "10:00" : null })),
    });
    expect(updated.days.map((d) => d.id)).toEqual(ids);
    expect(updated.days[1]).toMatchObject({ label: "Keynotes", startTime: "10:00" });
  });

  it("reordering renumbers by date, keeps every id, and does not trip the unique day number", async () => {
    const e = await getEvent(host, eventId);
    // Swap the dates of day 1 and day 3, and shift day 2.
    const updated = await updateEvent(host, eventId, {
      name: `Edit ${run}`,
      days: [
        { id: ids[0], date: "2026-12-10" },
        { id: ids[1], date: "2026-12-05" },
        { id: ids[2], date: "2026-12-01" },
      ],
    });
    expect(updated.days.map((d) => [d.id, d.dayNumber, ymd(d.date)])).toEqual([
      [ids[2], 1, "2026-12-01"],
      [ids[1], 2, "2026-12-05"],
      [ids[0], 3, "2026-12-10"],
    ]);
    expect(ymd(updated.date)).toBe("2026-12-01"); // the event mirrors its new first day
    void e;
  });

  it("adds a day and numbers it by its date", async () => {
    const e = await getEvent(host, eventId);
    const updated = await updateEvent(host, eventId, {
      name: `Edit ${run}`,
      days: [...e.days.map((d) => ({ id: d.id, date: ymd(d.date) })), { date: "2026-12-03", label: "Added" }],
    });
    expect(updated.days.map((d) => [d.dayNumber, ymd(d.date)])).toEqual([
      [1, "2026-12-01"],
      [2, "2026-12-03"],
      [3, "2026-12-05"],
      [4, "2026-12-10"],
    ]);
    expect(updated.days[1].label).toBe("Added");
    const audit = await db.auditLog.findFirstOrThrow({ where: { action: "EVENT_UPDATED", entityId: eventId }, orderBy: { createdAt: "desc" } });
    expect(audit.metadata).toMatchObject({ days: 4, added: 1, removed: 0 });
  });

  it("rejects a day from another event, an unknown id and the same id twice", async () => {
    const foreign = (await createEvent(other, { name: `Foreign ${run}`, certificateCode: "FRN", date: "2026-12-01" })).days[0];
    const e = await getEvent(host, eventId);
    const base = e.days.map((d) => ({ id: d.id, date: ymd(d.date) }));
    expect(await code(updateEvent(host, eventId, { name: "x1", days: [...base, { id: foreign.id, date: "2026-12-20" }] }))).toBe("INVALID_INPUT");
    expect(await code(updateEvent(host, eventId, { name: "x2", days: [...base, { id: "nope", date: "2026-12-20" }] }))).toBe("INVALID_INPUT");
    expect(await code(updateEvent(host, eventId, { name: "x3", days: [base[0], { ...base[0], date: "2026-12-21" }] }))).toBe("INVALID_INPUT");
    expect(await daysOf(eventId)).toHaveLength(4); // nothing changed
  });

  it("the one-date shorthand edits a single-day event in place but refuses to collapse a multi-day one", async () => {
    expect(await code(updateEvent(host, eventId, { name: "Collapse", date: "2026-12-01" }))).toBe("INVALID_INPUT");
    expect(await daysOf(eventId)).toHaveLength(4);

    const single = await createEvent(host, { name: `Shorthand ${run}`, certificateCode: "SHT", date: "2026-10-24" });
    const dayId = single.days[0].id;
    const updated = await updateEvent(host, single.id, { name: `Shorthand ${run}`, date: "2026-10-30", startTime: "08:00" });
    expect(updated.days).toHaveLength(1);
    expect(updated.days[0]).toMatchObject({ id: dayId, startTime: "08:00" });
    expect(ymd(updated.days[0].date)).toBe("2026-10-30");
    expect(ymd(updated.date)).toBe("2026-10-30");
  });

  it("removes a day that has no data", async () => {
    const e = await getEvent(host, eventId);
    const keep = e.days.slice(0, 3).map((d) => ({ id: d.id, date: ymd(d.date) }));
    const updated = await updateEvent(host, eventId, { name: `Edit ${run}`, days: keep });
    expect(updated.days).toHaveLength(3);
    expect(updated.days.map((d) => d.dayNumber)).toEqual([1, 2, 3]);
  });
});

describe("days that hold data are protected", () => {
  it("a day with a check-in cannot be removed, and the failed edit changes nothing", async () => {
    const e = await createEvent(host, { name: `Protect ${run}`, certificateCode: "PRT", days: [{ date: "2026-12-01" }, { date: "2026-12-02" }, { date: "2026-12-03" }] });
    await attend(e.id, e.days[1].id, "chk");

    const withoutDay2 = [e.days[0], e.days[2]].map((d) => ({ id: d.id, date: ymd(d.date) }));
    expect(await code(updateEvent(host, e.id, { name: "Renamed", days: withoutDay2 }))).toBe("CONFLICT");
    const after = await getEvent(host, e.id);
    expect(after.name).toBe(`Protect ${run}`); // the whole edit rolled back, including the name
    expect(after.days).toHaveLength(3);

    // Changing that day's date or name is still allowed.
    const moved = await updateEvent(host, e.id, {
      name: `Protect ${run}`,
      days: e.days.map((d) => ({ id: d.id, date: ymd(d.date), label: d.id === e.days[1].id ? "Moved" : null })),
    });
    expect(moved.days[1].label).toBe("Moved");
  });

  it("a day with a certificate cannot be removed either", async () => {
    const e = await createEvent(host, { name: `Certday ${run}`, certificateCode: "CRD", days: [{ date: "2026-12-01" }, { date: "2026-12-02" }] });
    const p = await attend(e.id, e.days[0].id, "crt");
    await db.certificate.create({
      data: {
        certificateId: `CERT-CRD-2026-${String(900000 + Math.floor(Math.random() * 99999))}`,
        eventId: e.id,
        participantId: p.id,
        templateId,
        dayId: e.days[0].id,
        scope: e.days[0].id,
        participantName: p.name,
        fileKey: `certificates/${e.id}/x.pdf`,
        fileUrl: "/x",
      },
    });
    expect(await code(updateEvent(host, e.id, { name: "Valid name", days: [{ id: e.days[1].id, date: ymd(e.days[1].date) }] }))).toBe("CONFLICT");
    expect((await daysOf(e.id)).length).toBe(2);
  });
});

describe("what the schedule does to the rest of the event", () => {
  it("removing days keeps the completion certificate settings valid", async () => {
    const e = await createEvent(host, { name: `Reconcile ${run}`, certificateCode: "RCN", days: [{ date: "2026-12-01" }, { date: "2026-12-02" }, { date: "2026-12-03" }] });
    await db.event.update({ where: { id: e.id }, data: { completionEnabled: true, completionTemplateId: templateId, completionMinDays: 3 } });
    const ref = (d: { id: string; date: Date }) => ({ id: d.id, date: ymd(d.date) });

    // 3 -> 2 days: a minimum of 3 no longer fits, so it falls back to "every day". Completion stays on.
    const two = await updateEvent(host, e.id, { name: `Reconcile ${run}`, days: e.days.slice(0, 2).map(ref) });
    expect(two).toMatchObject({ completionEnabled: true, completionMinDays: null, completionTemplateId: templateId });

    // 2 -> 1 day: a completion certificate needs two days, so it is switched off.
    const one = await updateEvent(host, e.id, { name: `Reconcile ${run}`, days: e.days.slice(0, 1).map(ref) });
    expect(one).toMatchObject({ completionEnabled: false, completionMinDays: null, completionTemplateId: null });
  });

  it("a minimum that still fits is left alone", async () => {
    const e = await createEvent(host, { name: `Keepmin ${run}`, certificateCode: "KMN", days: [{ date: "2026-12-01" }, { date: "2026-12-02" }, { date: "2026-12-03" }, { date: "2026-12-04" }] });
    await db.event.update({ where: { id: e.id }, data: { completionEnabled: true, completionTemplateId: templateId, completionMinDays: 2 } });
    const updated = await updateEvent(host, e.id, { name: `Keepmin ${run}`, days: e.days.slice(0, 3).map((d) => ({ id: d.id, date: ymd(d.date) })) });
    expect(updated).toMatchObject({ completionEnabled: true, completionMinDays: 2 });
  });

  it("removing the day that was open closes the event's check-in", async () => {
    const e = await createEvent(host, { name: `Openday ${run}`, certificateCode: "OPD", days: [{ date: "2026-12-01" }, { date: "2026-12-02" }] });
    await db.eventDay.update({ where: { id: e.days[1].id }, data: { attendanceStatus: "OPEN" } });
    await db.event.update({ where: { id: e.id }, data: { status: "ATTENDANCE_OPEN", attendanceStatus: "OPEN" } });

    const updated = await updateEvent(host, e.id, { name: `Openday ${run}`, days: [{ id: e.days[0].id, date: ymd(e.days[0].date) }] });
    expect(updated).toMatchObject({ attendanceStatus: "CLOSED", status: "ATTENDANCE_CLOSED" });
  });

  it("completing an event, or sending it back to draft, closes every day", async () => {
    const e = await createEvent(host, { name: `Complete ${run}`, certificateCode: "CMP", days: [{ date: "2026-12-01" }, { date: "2026-12-02" }, { date: "2026-12-03" }] });
    await db.eventDay.updateMany({ where: { eventId: e.id }, data: { attendanceStatus: "OPEN" } });
    await db.event.update({ where: { id: e.id }, data: { status: "ONGOING", attendanceStatus: "OPEN" } });

    const done = await transitionEvent(host, e.id, "COMPLETED");
    expect(done).toMatchObject({ status: "COMPLETED", attendanceStatus: "CLOSED" });
    expect((await daysOf(e.id)).every((d) => d.attendanceStatus === "CLOSED")).toBe(true);

    const draft = await createEvent(host, { name: `Backdraft ${run}`, certificateCode: "BDR", days: [{ date: "2026-12-01" }, { date: "2026-12-02" }] });
    await transitionEvent(host, draft.id, "PUBLISHED");
    await db.eventDay.updateMany({ where: { eventId: draft.id }, data: { attendanceStatus: "OPEN" } });
    const back = await transitionEvent(host, draft.id, "DRAFT");
    expect(back.attendanceStatus).toBe("CLOSED");
    expect((await daysOf(draft.id)).every((d) => d.attendanceStatus === "CLOSED")).toBe(true);
  });

  it("getEvent reports which days hold data, for the schedule editor", async () => {
    const e = await createEvent(host, { name: `Counts ${run}`, certificateCode: "CNT", days: [{ date: "2026-12-01" }, { date: "2026-12-02" }] });
    await attend(e.id, e.days[0].id, "cnt");
    const full = await getEvent(host, e.id);
    expect(full.days.map((d) => d._count)).toEqual([
      { attendances: 1, certificates: 0 },
      { attendances: 0, certificates: 0 },
    ]);
  });
});
