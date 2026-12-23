import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db/client";
import { AppError } from "@/lib/errors";
import type { Actor } from "@/lib/auth/access";
import { createEvent, transitionEvent } from "@/server/services/event.service";
import { importParticipants } from "@/server/services/participant.service";
import {
  closeAttendance,
  getAttendance,
  getEventForAttendance,
  markAttendance,
  openAttendance,
  setAttendanceManually,
  setCheckInMode,
} from "@/server/services/attendance.service";
import { countPresentPeople, getEventStats, presentCountsByEvent } from "@/server/repositories/event.repository";
import { clearTestAuthRateLimits, deleteAuditLogs } from "../helpers/cleanup";

const run = `ma${Date.now().toString(36)}`;
const email = (n: string) => `${n}.${run}@aitbaar-test.example`;
const userIds: string[] = [];
let host: Actor;
let other: Actor;
let n = 0;
const ip = () => `ma-${run}-${n++}`;

async function makeUser(name: string): Promise<Actor> {
  const u = await db.user.create({
    data: { id: `${run}-${name}`, name: `${name} ${run}`, email: email(name), role: "HOST", emailVerified: true },
  });
  userIds.push(u.id);
  return { id: u.id, name: u.name, email: u.email, role: u.role };
}

async function code(p: Promise<unknown>) {
  return p.then(
    () => null,
    (e: unknown) => (e instanceof AppError ? e.code : `OTHER:${e instanceof Error ? e.message : String(e)}`),
  );
}

const PEOPLE = ["ali", "sara", "omar", "zoya"];

/** A published event with the given dates and the four test participants registered. */
async function setup(label: string, opts: { days?: number; mode?: "EVENT_LINK" | "DAY_LINKS"; owner?: Actor } = {}) {
  const total = opts.days ?? 3;
  const owner = opts.owner ?? host;
  const event = await createEvent(owner, {
    name: `${label} ${run}`,
    certificateCode: label.slice(0, 3).toUpperCase().padEnd(3, "X"),
    checkInMode: opts.mode,
    days: Array.from({ length: total }, (_, i) => ({ date: `2026-11-0${i + 1}` })),
  });
  await importParticipants(owner, event.id, "name,email\n" + PEOPLE.map((p) => `${p} Person,${email(p)}`).join("\n") + "\n");
  await transitionEvent(owner, event.id, "PUBLISHED");
  const ids: Record<string, string> = {};
  for (const p of await db.participant.findMany({ where: { email: { in: PEOPLE.map(email) } } })) ids[p.email.split(".")[0]] = p.id;
  const fresh = await db.event.findUniqueOrThrow({ where: { id: event.id }, include: { days: { orderBy: { dayNumber: "asc" } } } });
  return { event: fresh, days: fresh.days, ids };
}

const reload = (id: string) => db.event.findUniqueOrThrow({ where: { id }, include: { days: { orderBy: { dayNumber: "asc" } } } });

beforeAll(async () => {
  host = await makeUser("host");
  other = await makeUser("other");
});

afterAll(async () => {
  const events = await db.event.findMany({ where: { createdById: { in: userIds } }, select: { id: true } });
  const ids = events.map((e) => e.id);
  const participants = await db.participant.findMany({ where: { email: { endsWith: `${run}@aitbaar-test.example` } }, select: { id: true } });
  await deleteAuditLogs(
    { where: { OR: [{ userId: { in: userIds } }, { entityId: { in: ids } }] } },
    { eventIds: ids, participantIds: participants.map((p) => p.id) },
  );
  await db.event.deleteMany({ where: { id: { in: ids } } });
  await db.participant.deleteMany({ where: { id: { in: participants.map((p) => p.id) } } });
  await db.throttle.deleteMany({ where: { key: { contains: run } } });
  await clearTestAuthRateLimits();
  await db.user.deleteMany({ where: { id: { in: userIds } } });
  await db.$disconnect();
});

describe("whole-event link: one day open at a time", () => {
  let s: Awaited<ReturnType<typeof setup>>;

  it("setup", async () => {
    s = await setup("Wholelink");
    expect(s.event.checkInMode).toBe("EVENT_LINK");
  });

  it("nobody can check in until a day is opened", async () => {
    expect(await code(markAttendance(s.event.attendanceToken, email("ali"), { ip: ip() }))).toBe("ATTENDANCE_CLOSED");
    expect((await getEventForAttendance(s.event.attendanceToken))?.attendanceStatus).toBe("CLOSED");
  });

  it("opening on a multi-day event needs a day, and a day from another event is refused", async () => {
    expect(await code(openAttendance(host, s.event.id))).toBe("INVALID_INPUT");
    const foreign = await setup("Foreign", { owner: other });
    expect(await code(openAttendance(host, s.event.id, foreign.days[0].id))).toBe("NOT_FOUND");
    expect(await code(openAttendance(other, s.event.id, s.days[0].id))).toBe("NOT_FOUND"); // not their event
  });

  it("opening day 1 opens the event too, and the public page shows which day it is", async () => {
    const opened = await openAttendance(host, s.event.id, s.days[0].id);
    expect(opened).toMatchObject({ status: "ATTENDANCE_OPEN", attendanceStatus: "OPEN" });
    const page = await getEventForAttendance(s.event.attendanceToken);
    expect(page).toMatchObject({ attendanceStatus: "OPEN", totalDays: 3, day: { dayNumber: 1 } });
    const audit = await db.auditLog.findFirstOrThrow({ where: { action: "ATTENDANCE_OPENED", entityId: s.event.id } });
    expect(audit.metadata).toMatchObject({ dayId: s.days[0].id, dayNumber: 1 });
  });

  it("a second day cannot be opened while one is open, and an already open day cannot be reopened", async () => {
    expect(await code(openAttendance(host, s.event.id, s.days[1].id))).toBe("CONFLICT");
    expect(await code(openAttendance(host, s.event.id, s.days[0].id))).toBe("INVALID_TRANSITION");
    expect((await reload(s.event.id)).days.map((d) => d.attendanceStatus)).toEqual(["OPEN", "CLOSED", "CLOSED"]);
  });

  it("registered people check in to the open day, once", async () => {
    const r = await markAttendance(s.event.attendanceToken, `  ${email("ali").toUpperCase()} `, { ip: ip() });
    expect(r).toMatchObject({ dayNumber: 1, totalDays: 3 });
    await markAttendance(s.event.attendanceToken, email("sara"), { ip: ip() });
    expect(await code(markAttendance(s.event.attendanceToken, email("ali"), { ip: ip() }))).toBe("ALREADY_CHECKED_IN");
    expect(await db.attendance.count({ where: { dayId: s.days[0].id } })).toBe(2);
  });

  it("an unregistered email, a malformed email and a bad link are rejected", async () => {
    expect(await code(markAttendance(s.event.attendanceToken, email("stranger"), { ip: ip() }))).toBe("NOT_REGISTERED");
    expect(await code(markAttendance(s.event.attendanceToken, "nope", { ip: ip() }))).toBe("INVALID_INPUT");
    expect(await code(markAttendance("doesNotExist1", email("ali"), { ip: ip() }))).toBe("ATTENDANCE_INVALID_LINK");
    expect(await code(markAttendance("../etc", email("ali"), { ip: ip() }))).toBe("ATTENDANCE_INVALID_LINK");
  });

  it("closing the day closes the event's check-in and rejects latecomers", async () => {
    const closed = await closeAttendance(host, s.event.id, s.days[0].id);
    expect(closed).toMatchObject({ status: "ATTENDANCE_CLOSED", attendanceStatus: "CLOSED" });
    expect(await code(markAttendance(s.event.attendanceToken, email("omar"), { ip: ip() }))).toBe("ATTENDANCE_CLOSED");
    expect(await code(closeAttendance(host, s.event.id))).toBe("INVALID_TRANSITION"); // nothing is open
  });

  it("the same person can attend the next day, and day 3 stays closed", async () => {
    await openAttendance(host, s.event.id, s.days[1].id);
    await markAttendance(s.event.attendanceToken, email("ali"), { ip: ip() }); // already attended day 1: fine
    await markAttendance(s.event.attendanceToken, email("omar"), { ip: ip() });
    expect(await code(markAttendance(s.event.attendanceToken, email("ali"), { ip: ip() }))).toBe("ALREADY_CHECKED_IN");
    await closeAttendance(host, s.event.id);
    expect(await db.attendance.count({ where: { eventId: s.event.id } })).toBe(4);
    expect(await db.attendance.count({ where: { dayId: s.days[2].id } })).toBe(0);
    expect(await db.attendance.count({ where: { dayId: s.days[1].id, participantId: s.ids.ali } })).toBe(1);
  });

  it("closing without a day closes whatever is open", async () => {
    await openAttendance(host, s.event.id, s.days[2].id);
    const closed = await closeAttendance(host, s.event.id);
    expect(closed.attendanceStatus).toBe("CLOSED");
    expect((await reload(s.event.id)).days.every((d) => d.attendanceStatus === "CLOSED")).toBe(true);
  });

  it("closing a day that is not open, or does not belong to the event, is refused", async () => {
    expect(await code(closeAttendance(host, s.event.id, s.days[0].id))).toBe("INVALID_TRANSITION");
    const foreign = await setup("Foreign2", { owner: other });
    expect(await code(closeAttendance(host, s.event.id, foreign.days[0].id))).toBe("NOT_FOUND");
  });

  it("other organizers cannot open or close it", async () => {
    expect(await code(openAttendance(other, s.event.id, s.days[0].id))).toBe("NOT_FOUND");
    expect(await code(closeAttendance(other, s.event.id))).toBe("NOT_FOUND");
  });
});

describe("single-day events work with no day choice", () => {
  it("open, check in, close", async () => {
    const s = await setup("Oneday", { days: 1 });
    await openAttendance(host, s.event.id); // no day needed
    await markAttendance(s.event.attendanceToken, email("ali"), { ip: ip() });
    expect(await code(markAttendance(s.event.attendanceToken, email("ali"), { ip: ip() }))).toBe("ALREADY_CHECKED_IN");
    expect((await getEventForAttendance(s.event.attendanceToken))?.day).toMatchObject({ dayNumber: 1 });
    await closeAttendance(host, s.event.id);
    expect(await code(markAttendance(s.event.attendanceToken, email("sara"), { ip: ip() }))).toBe("ATTENDANCE_CLOSED");
  });
});

describe("a link per day: days can run in parallel", () => {
  let s: Awaited<ReturnType<typeof setup>>;

  it("setup: every day has its own link and the event link does nothing", async () => {
    s = await setup("Daylinks", { mode: "DAY_LINKS" });
    expect(s.days.every((d) => d.attendanceToken)).toBe(true);
    await openAttendance(host, s.event.id, s.days[0].id);
    expect(await code(markAttendance(s.event.attendanceToken, email("ali"), { ip: ip() }))).toBe("ATTENDANCE_INVALID_LINK");
    expect(await getEventForAttendance(s.event.attendanceToken)).toBeNull();
  });

  it("a day's link only works while that day is open, and checks into that day", async () => {
    const [d1, d2, d3] = s.days.map((d) => d.attendanceToken as string);
    const r = await markAttendance(d1, email("ali"), { ip: ip() });
    expect(r).toMatchObject({ dayNumber: 1 });
    expect(await code(markAttendance(d2, email("ali"), { ip: ip() }))).toBe("ATTENDANCE_CLOSED"); // day 2 is closed
    expect(await code(markAttendance(d3, email("ali"), { ip: ip() }))).toBe("ATTENDANCE_CLOSED");
    expect((await getEventForAttendance(d2))).toMatchObject({ attendanceStatus: "CLOSED", day: { dayNumber: 2 } });
  });

  it("two days can be open at once, and the event stays open until the last one closes", async () => {
    await openAttendance(host, s.event.id, s.days[1].id);
    expect((await reload(s.event.id)).days.map((d) => d.attendanceStatus)).toEqual(["OPEN", "OPEN", "CLOSED"]);
    await markAttendance(s.days[1].attendanceToken as string, email("ali"), { ip: ip() }); // same person, second day, in parallel
    await closeAttendance(host, s.event.id, s.days[0].id);
    expect(await reload(s.event.id)).toMatchObject({ attendanceStatus: "OPEN", status: "ATTENDANCE_OPEN" }); // day 2 still open
    await closeAttendance(host, s.event.id, s.days[1].id);
    expect(await reload(s.event.id)).toMatchObject({ attendanceStatus: "CLOSED", status: "ATTENDANCE_CLOSED" });
  });

  it("the check-in mode cannot be changed while any day is open", async () => {
    await openAttendance(host, s.event.id, s.days[2].id);
    expect(await code(setCheckInMode(host, s.event.id, "EVENT_LINK"))).toBe("CONFLICT");
    expect((await reload(s.event.id)).checkInMode).toBe("DAY_LINKS");
    await closeAttendance(host, s.event.id);
  });

  it("switching to a whole-event link retires every day link, and back creates fresh ones", async () => {
    const oldTokens = s.days.map((d) => d.attendanceToken as string);
    await setCheckInMode(host, s.event.id, "EVENT_LINK");
    const after = await reload(s.event.id);
    expect(after.checkInMode).toBe("EVENT_LINK");
    expect(after.days.every((d) => d.attendanceToken === null)).toBe(true);
    await openAttendance(host, s.event.id, s.days[0].id);
    for (const t of oldTokens) expect(await code(markAttendance(t, email("sara"), { ip: ip() })), "old day link").toBe("ATTENDANCE_INVALID_LINK");
    expect(await markAttendance(s.event.attendanceToken, email("sara"), { ip: ip() })).toMatchObject({ dayNumber: 1 });
    await closeAttendance(host, s.event.id);

    await setCheckInMode(host, s.event.id, "DAY_LINKS");
    const back = await reload(s.event.id);
    const fresh = back.days.map((d) => d.attendanceToken as string);
    expect(fresh.every(Boolean)).toBe(true);
    expect(fresh.some((t) => oldTokens.includes(t))).toBe(false);
    expect(await code(markAttendance(s.event.attendanceToken, email("sara"), { ip: ip() }))).toBe("ATTENDANCE_INVALID_LINK");
  });

  it("only the organizer can change the mode, and setting the same mode is a no-op", async () => {
    expect(await code(setCheckInMode(other, s.event.id, "EVENT_LINK"))).toBe("NOT_FOUND");
    const before = await reload(s.event.id);
    await setCheckInMode(host, s.event.id, "DAY_LINKS");
    expect((await reload(s.event.id)).days.map((d) => d.attendanceToken)).toEqual(before.days.map((d) => d.attendanceToken));
  });
});

describe("concurrency and limits", () => {
  it("five simultaneous check-ins by one person record exactly one attendance", async () => {
    const s = await setup("Race");
    await openAttendance(host, s.event.id, s.days[0].id);
    const results = await Promise.all(
      Array.from({ length: 5 }, () => markAttendance(s.event.attendanceToken, email("zoya"), { ip: ip() }).then(() => "ok", (e: AppError) => e.code)),
    );
    expect(results.filter((r) => r === "ok")).toHaveLength(1);
    expect(results.filter((r) => r === "ALREADY_CHECKED_IN")).toHaveLength(4);
    expect(await db.attendance.count({ where: { dayId: s.days[0].id, participantId: s.ids.zoya } })).toBe(1);
  });

  it("wrong-email guessing is limited per day, so one day's limit does not lock out the next", async () => {
    const s = await setup("Limit");
    await openAttendance(host, s.event.id, s.days[0].id);
    const codes: (string | null)[] = [];
    for (let i = 0; i < 7; i++) codes.push(await code(markAttendance(s.event.attendanceToken, email("stranger"), { ip: ip() })));
    expect(codes.slice(0, 5)).toEqual(Array(5).fill("NOT_REGISTERED"));
    expect(codes.slice(5)).toEqual(["RATE_LIMITED", "RATE_LIMITED"]);

    await closeAttendance(host, s.event.id);
    await openAttendance(host, s.event.id, s.days[1].id);
    expect(await code(markAttendance(s.event.attendanceToken, email("stranger"), { ip: ip() }))).toBe("NOT_REGISTERED"); // new day, new allowance
  });

  it("limits repeated attempts from one address", async () => {
    const s = await setup("Iplimit");
    await openAttendance(host, s.event.id, s.days[0].id);
    const same = ip();
    const codes: (string | null)[] = [];
    for (let i = 0; i < 12; i++) codes.push(await code(markAttendance(s.event.attendanceToken, email(`guess${i}`), { ip: same })));
    expect(codes).toContain("RATE_LIMITED");
  });

  it("a person registered for another event cannot check in here", async () => {
    const a = await setup("Eventa");
    await db.participant.create({ data: { name: "Only B", email: email("onlyb") } });
    const bEvent = await createEvent(host, { name: `Eventb ${run}`, certificateCode: "EVB", days: [{ date: "2026-11-01" }] });
    await importParticipants(host, bEvent.id, `name,email\nOnly B,${email("onlyb")}\n`);
    await openAttendance(host, a.event.id, a.days[0].id);
    expect(await code(markAttendance(a.event.attendanceToken, email("onlyb"), { ip: ip() }))).toBe("NOT_REGISTERED");
  });

  it("a suspended organizer's check-in is closed, and reactivating brings it back", async () => {
    const s = await setup("Suspended", { owner: other });
    await openAttendance(other, s.event.id, s.days[0].id);
    await db.user.update({ where: { id: other.id }, data: { suspendedAt: new Date() } });
    try {
      expect(await code(markAttendance(s.event.attendanceToken, email("ali"), { ip: ip() }))).toBe("ATTENDANCE_CLOSED");
      expect((await getEventForAttendance(s.event.attendanceToken))?.attendanceStatus).toBe("CLOSED");
    } finally {
      await db.user.update({ where: { id: other.id }, data: { suspendedAt: null } });
    }
    expect(await markAttendance(s.event.attendanceToken, email("ali"), { ip: ip() })).toMatchObject({ dayNumber: 1 });
  });
});

describe("manual correction and the attendance table", () => {
  let s: Awaited<ReturnType<typeof setup>>;

  it("setup: ali attends all 3 days, sara 2, omar 1, zoya none", async () => {
    s = await setup("Table");
    const rows: [string, number[]][] = [["ali", [0, 1, 2]], ["sara", [0, 1]], ["omar", [2]]];
    for (const [who, dayIdx] of rows) for (const i of dayIdx) await setAttendanceManually(host, s.event.id, s.ids[who], true, s.days[i].id);
    expect(await db.attendance.count({ where: { eventId: s.event.id } })).toBe(6);
  });

  it("a multi-day correction needs a day, and refuses unregistered people and foreign days", async () => {
    expect(await code(setAttendanceManually(host, s.event.id, s.ids.zoya, true))).toBe("INVALID_INPUT");
    const stranger = await db.participant.create({ data: { name: "Stranger", email: email("stranger2") } });
    expect(await code(setAttendanceManually(host, s.event.id, stranger.id, true, s.days[0].id))).toBe("NOT_REGISTERED");
    const foreign = await setup("Foreign3", { owner: other });
    expect(await code(setAttendanceManually(host, s.event.id, s.ids.zoya, true, foreign.days[0].id))).toBe("NOT_FOUND");
    expect(await code(setAttendanceManually(other, s.event.id, s.ids.zoya, true, s.days[0].id))).toBe("NOT_FOUND");
  });

  it("corrections are audited with the day, and a change that changes nothing is not", async () => {
    const count = () => db.auditLog.count({ where: { action: "ATTENDANCE_MANUALLY_UPDATED", entityId: { startsWith: `${s.days[0].id}:` } } });
    const before = await count();
    await setAttendanceManually(host, s.event.id, s.ids.ali, true, s.days[0].id); // already present
    expect(await count()).toBe(before);
    await setAttendanceManually(host, s.event.id, s.ids.ali, false, s.days[0].id);
    // Newest entry for this person and day: the setup also logged a PRESENT correction for the same pair.
    const log = await db.auditLog.findFirstOrThrow({
      where: { action: "ATTENDANCE_MANUALLY_UPDATED", entityId: `${s.days[0].id}:${s.ids.ali}` },
      orderBy: { createdAt: "desc" },
    });
    // Restore first so a failing assertion below cannot leave the data wrong for the tests that follow.
    await setAttendanceManually(host, s.event.id, s.ids.ali, true, s.days[0].id);
    expect(log.metadata).toMatchObject({ dayId: s.days[0].id, dayNumber: 1, from: "PRESENT", to: "ABSENT" });
    expect(await db.attendance.count({ where: { dayId: s.days[0].id, participantId: s.ids.ali } })).toBe(1);
  });

  it("stats count people, not check-ins", async () => {
    const st = await getEventStats(s.event.id);
    expect(st).toMatchObject({ registered: 4, totalDays: 3, present: 3, absent: 1, checkIns: 6, attendedAllDays: 1, attendanceRate: 75 });
    expect(st.perDay.map((d) => d.present)).toEqual([2, 2, 2]);
  });

  it("event-wide filters: attended any day, none, every day, some days", async () => {
    const names = async (filter: "all" | "present" | "absent" | "complete" | "partial") =>
      (await getAttendance(host, s.event.id, { filter })).items.map((i) => i.name.split(" ")[0]).sort();
    expect(await names("all")).toEqual(["ali", "omar", "sara", "zoya"]);
    expect(await names("present")).toEqual(["ali", "omar", "sara"]);
    expect(await names("absent")).toEqual(["zoya"]);
    expect(await names("complete")).toEqual(["ali"]);
    expect(await names("partial")).toEqual(["omar", "sara"]);
  });

  it("per-day filters look at that day alone", async () => {
    const day = (i: number) => s.days[i].id;
    const names = async (i: number, filter: "present" | "absent") =>
      (await getAttendance(host, s.event.id, { filter, dayId: day(i) })).items.map((x) => x.name.split(" ")[0]).sort();
    expect(await names(0, "present")).toEqual(["ali", "sara"]);
    expect(await names(2, "present")).toEqual(["ali", "omar"]);
    expect(await names(2, "absent")).toEqual(["sara", "zoya"]);
    expect(await code(getAttendance(host, s.event.id, { dayId: "nope" }))).toBe("NOT_FOUND");
  });

  it("each row shows the days attended and a cell per day", async () => {
    const t = await getAttendance(host, s.event.id);
    const sara = t.items.find((i) => i.name.startsWith("sara"))!;
    expect(sara.daysAttended).toBe(2);
    expect(sara.perDay.map((d) => d.present)).toEqual([true, true, false]);
    expect(sara.perDay.map((d) => d.dayId)).toEqual(s.days.map((d) => d.id));
    expect(sara.status).toBe("PRESENT");
    expect(t.items.find((i) => i.name.startsWith("zoya"))).toMatchObject({ daysAttended: 0, status: "ABSENT", checkedInAt: null });
    expect(t.days.map((d) => d.dayNumber)).toEqual([1, 2, 3]);
  });

  it("search and pagination work together with the filter", async () => {
    expect((await getAttendance(host, s.event.id, { q: email("sara").toUpperCase() })).total).toBe(1);
    const page = await getAttendance(host, s.event.id, { filter: "present", page: 2, pageSize: 2 });
    expect(page.total).toBe(3);
    expect(page.items).toHaveLength(1);
  });

  it("distinct-people helpers do not count a person once per day", async () => {
    const counts = await presentCountsByEvent([s.event.id, "missing"]);
    expect(counts.get(s.event.id)).toBe(3); // not 6
    expect(counts.has("missing")).toBe(false);
    expect((await presentCountsByEvent([])).size).toBe(0);
    expect(await countPresentPeople(host.id)).toBeGreaterThanOrEqual(3);
  });
});

describe("the event's own status follows its days", () => {
  it("open, close, open, close, completed", async () => {
    const s = await setup("Statuses");
    const e = () => reload(s.event.id);
    expect(await e()).toMatchObject({ status: "PUBLISHED", attendanceStatus: "CLOSED" });
    await openAttendance(host, s.event.id, s.days[0].id);
    expect(await e()).toMatchObject({ status: "ATTENDANCE_OPEN", attendanceStatus: "OPEN" });
    await closeAttendance(host, s.event.id);
    expect(await e()).toMatchObject({ status: "ATTENDANCE_CLOSED", attendanceStatus: "CLOSED" });
    await openAttendance(host, s.event.id, s.days[1].id); // reopening from ATTENDANCE_CLOSED is allowed
    expect(await e()).toMatchObject({ status: "ATTENDANCE_OPEN", attendanceStatus: "OPEN" });
    await closeAttendance(host, s.event.id);
    const done = await transitionEvent(host, s.event.id, "COMPLETED");
    expect(done).toMatchObject({ status: "COMPLETED", attendanceStatus: "CLOSED" });
    expect(await code(openAttendance(host, s.event.id, s.days[2].id))).toBe("INVALID_TRANSITION");
  });

  it("a draft event cannot open attendance", async () => {
    const draft = await createEvent(host, { name: `Draft ${run}`, certificateCode: "DRF", days: [{ date: "2026-11-01" }, { date: "2026-11-02" }] });
    const days = await db.eventDay.findMany({ where: { eventId: draft.id }, orderBy: { dayNumber: "asc" } });
    expect(await code(openAttendance(host, draft.id, days[0].id))).toBe("INVALID_TRANSITION");
  });
});
