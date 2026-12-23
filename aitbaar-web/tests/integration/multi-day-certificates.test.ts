import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db/client";
import { deleteAuditLogs } from "../helpers/cleanup";
import { AppError } from "@/lib/errors";
import type { Actor } from "@/lib/auth/access";
import { setStorageProvider } from "@/lib/storage";
import { validateTemplateImage } from "@/lib/validation/image";
import { defaultTemplateConfig } from "@/lib/certificates/template-config";
import { createEvent, transitionEvent, updateCertificateSettings } from "@/server/services/event.service";
import { importParticipants } from "@/server/services/participant.service";
import { createCertificateTemplate } from "@/server/services/template.service";
import { closeAttendance, openAttendance } from "@/server/services/attendance.service";
import { getEventStats } from "@/server/repositories/event.repository";
import {
  checkCertificateEligibility,
  generateCertificate,
  getEligibleEvents,
  listCertificates,
  revokeCertificate,
  verifyCertificate,
} from "@/server/services/certificate.service";
import { MemoryStorage } from "../helpers/memory-storage";
import { makePng } from "../helpers/png";
import { textDrawCount } from "../helpers/pdf";

const run = `mc${Date.now().toString(36)}`;
const email = (n: string) => `${n}.${run}@aitbaar-test.example`;
const userIds: string[] = [];
const storage = new MemoryStorage();
let host: Actor;
let other: Actor;
let templateId: string;
let completionTemplateId: string;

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
const reason = async (p: Promise<{ eligible: boolean; reason?: string }>) => {
  const r = await p;
  return r.eligible ? "ELIGIBLE" : r.reason;
};

const PEOPLE = ["ali", "sara", "omar", "zoya"];

/** A published event with the four participants registered and attendance set up as given (person -> day indexes). */
async function setup(label: string, days: number, attendance: Record<string, number[]> = {}) {
  const event = await createEvent(host, {
    name: `${label} ${run}`,
    certificateCode: label.slice(0, 3).toUpperCase().padEnd(3, "X"),
    days: Array.from({ length: days }, (_, i) => ({ date: `2026-11-0${i + 1}` })),
  });
  await importParticipants(host, event.id, "name,email\n" + PEOPLE.map((p) => `${p} Person,${email(p)}`).join("\n") + "\n");
  await transitionEvent(host, event.id, "PUBLISHED");
  const ids: Record<string, string> = {};
  for (const p of await db.participant.findMany({ where: { email: { in: PEOPLE.map(email) } } })) ids[p.email.split(".")[0]] = p.id;
  const dayRows = await db.eventDay.findMany({ where: { eventId: event.id }, orderBy: { dayNumber: "asc" } });
  for (const [who, indexes] of Object.entries(attendance)) {
    for (const i of indexes) await db.attendance.create({ data: { eventId: event.id, dayId: dayRows[i].id, participantId: ids[who] } });
  }
  return { eventId: event.id, days: dayRows, ids };
}

const AFTER = new Date("2027-01-01T00:00:00Z");
const BEFORE = new Date("2026-10-01T00:00:00Z");

beforeAll(async () => {
  setStorageProvider(storage);
  host = await makeUser("host");
  other = await makeUser("other");

  // A template that also has the two multi-day fields, so we can see them rendered.
  const image = validateTemplateImage({ name: "bg.png", type: "image/png", bytes: makePng(900, 640) });
  const config = defaultTemplateConfig(900, 640);
  const name = config.fields[0];
  config.fields.push(
    { ...name, id: "dayLabel", type: "dayLabel", y: 380, height: 60, fontSize: 26, fontWeight: 400, minFontSize: 12, maxFontSize: 32 },
    { ...name, id: "attendanceSummary", type: "attendanceSummary", y: 450, height: 60, fontSize: 26, fontWeight: 400, minFontSize: 12, maxFontSize: 32 },
  );
  templateId = (await createCertificateTemplate(host, { name: `Day ${run}`, image, configuration: config })).id;
  completionTemplateId = (await createCertificateTemplate(host, { name: `Completion ${run}`, image, configuration: config })).id;
});

afterAll(async () => {
  setStorageProvider(null);
  const events = await db.event.findMany({ where: { createdById: { in: userIds } }, select: { id: true } });
  const ids = events.map((e) => e.id);
  const certs = await db.certificate.findMany({ where: { eventId: { in: ids } }, select: { id: true } });
  const templates = await db.certificateTemplate.findMany({ where: { createdById: { in: userIds } }, select: { id: true } });
  const participants = await db.participant.findMany({ where: { email: { endsWith: `${run}@aitbaar-test.example` } }, select: { id: true } });
  await deleteAuditLogs({
    where: { OR: [{ userId: { in: userIds } }, { entityId: { in: [...ids, ...certs.map((c) => c.id), ...templates.map((t) => t.id)] } }] },
  }, { eventIds: ids, participantIds: participants.map((p) => p.id) });
  await db.certificate.deleteMany({ where: { eventId: { in: ids } } });
  await db.event.deleteMany({ where: { id: { in: ids } } });
  await db.participant.deleteMany({ where: { id: { in: participants.map((p) => p.id) } } });
  await db.certificateTemplate.deleteMany({ where: { id: { in: templates.map((t) => t.id) } } });
  await db.user.deleteMany({ where: { id: { in: userIds } } });
  await db.$disconnect();
});

describe("certificate settings: day and completion are independent", () => {
  let s: Awaited<ReturnType<typeof setup>>;

  it("setup", async () => {
    s = await setup("Settings", 3);
  });

  it("any combination is allowed: day only, completion only, both, neither", async () => {
    const read = () => db.event.findUniqueOrThrow({ where: { id: s.eventId } });

    await updateCertificateSettings(host, s.eventId, { day: { enabled: true, templateId } });
    expect(await read()).toMatchObject({ certificateEnabled: true, certificateTemplateId: templateId, completionEnabled: false });

    await updateCertificateSettings(host, s.eventId, { completion: { enabled: true, templateId: completionTemplateId, minDays: null } });
    expect(await read()).toMatchObject({ certificateEnabled: true, completionEnabled: true, completionTemplateId, completionMinDays: null });

    await updateCertificateSettings(host, s.eventId, { day: { enabled: false, templateId } }); // completion only
    expect(await read()).toMatchObject({ certificateEnabled: false, completionEnabled: true, completionTemplateId });

    await updateCertificateSettings(host, s.eventId, { completion: { enabled: false, templateId: completionTemplateId, minDays: 2 } });
    expect(await read()).toMatchObject({ certificateEnabled: false, completionEnabled: false, completionMinDays: 2 }); // neither
  });

  it("changing one part leaves the other untouched", async () => {
    await updateCertificateSettings(host, s.eventId, { day: { enabled: true, templateId } });
    await updateCertificateSettings(host, s.eventId, { completion: { enabled: true, templateId: completionTemplateId, minDays: 2 } });
    await updateCertificateSettings(host, s.eventId, { day: { enabled: true, templateId: completionTemplateId } });
    expect(await db.event.findUniqueOrThrow({ where: { id: s.eventId } })).toMatchObject({
      certificateTemplateId: completionTemplateId,
      completionTemplateId,
      completionMinDays: 2,
    });
    await updateCertificateSettings(host, s.eventId, { day: { enabled: true, templateId } });
  });

  it("the original shape still works and means the day certificate", async () => {
    await updateCertificateSettings(host, s.eventId, { enabled: false, templateId });
    expect(await db.event.findUniqueOrThrow({ where: { id: s.eventId } })).toMatchObject({ certificateEnabled: false });
    await updateCertificateSettings(host, s.eventId, { enabled: true, templateId });
  });

  it("rejects what cannot work", async () => {
    expect(await code(updateCertificateSettings(host, s.eventId, {}))).toBe("INVALID_INPUT");
    expect(await code(updateCertificateSettings(host, s.eventId, { day: { enabled: true, templateId: null } }))).toBe("INVALID_INPUT");
    expect(await code(updateCertificateSettings(host, s.eventId, { completion: { enabled: true, templateId: null, minDays: null } }))).toBe("INVALID_INPUT");
    expect(await code(updateCertificateSettings(host, s.eventId, { completion: { enabled: true, templateId: completionTemplateId, minDays: 1 } }))).toBe("INVALID_INPUT");
    expect(await code(updateCertificateSettings(host, s.eventId, { completion: { enabled: true, templateId: completionTemplateId, minDays: 4 } }))).toBe("INVALID_INPUT");
    expect(await code(updateCertificateSettings(host, s.eventId, { completion: { enabled: true, templateId: completionTemplateId, minDays: 2.5 } }))).toBe("INVALID_INPUT");
  });

  it("a completion certificate is refused for a one-day event, but day certificates are fine", async () => {
    const one = await setup("Oneday", 1);
    expect(await code(updateCertificateSettings(host, one.eventId, { completion: { enabled: true, templateId: completionTemplateId, minDays: null } }))).toBe("INVALID_INPUT");
    await updateCertificateSettings(host, one.eventId, { day: { enabled: true, templateId } });
  });

  it("templates and events belong to their organizer", async () => {
    expect(await code(updateCertificateSettings(other, s.eventId, { day: { enabled: true, templateId } }))).toBe("NOT_FOUND"); // not their event
    const theirs = await setup("Theirs", 2);
    void theirs;
    const mine = await createEvent(other, { name: `Mine ${run}`, certificateCode: "MIN", days: [{ date: "2026-11-01" }, { date: "2026-11-02" }] });
    expect(await code(updateCertificateSettings(other, mine.id, { day: { enabled: true, templateId } }))).toBe("NOT_FOUND"); // not their template
  });
});

describe("day certificates", () => {
  let s: Awaited<ReturnType<typeof setup>>;

  it("setup: ali attends all 3 days, sara days 1 and 2, omar day 3, zoya none", async () => {
    s = await setup("Daycerts", 3, { ali: [0, 1, 2], sara: [0, 1], omar: [2] });
    await updateCertificateSettings(host, s.eventId, { day: { enabled: true, templateId } });
  });

  it("eligibility is per day and decided on the server", async () => {
    const e = (who: string, i: number) => reason(checkCertificateEligibility({ participantId: s.ids[who], eventId: s.eventId, dayId: s.days[i].id }));
    expect(await e("ali", 0)).toBe("ELIGIBLE");
    expect(await e("ali", 2)).toBe("ELIGIBLE");
    expect(await e("sara", 1)).toBe("ELIGIBLE");
    expect(await e("sara", 2)).toBe("NOT_ATTENDED"); // missed day 3
    expect(await e("omar", 0)).toBe("NOT_ATTENDED");
    expect(await e("omar", 2)).toBe("ELIGIBLE");
    expect(await e("zoya", 0)).toBe("NOT_ATTENDED"); // registered is not attended
  });

  it("a multi-day certificate must name its day, and the day must belong to the event", async () => {
    expect(await reason(checkCertificateEligibility({ participantId: s.ids.ali, eventId: s.eventId }))).toBe("DAY_REQUIRED");
    expect(await reason(checkCertificateEligibility({ participantId: s.ids.ali, eventId: s.eventId, dayId: "nope" }))).toBe("DAY_NOT_FOUND");
    const foreign = await setup("Foreign", 2, { ali: [0] });
    expect(await reason(checkCertificateEligibility({ participantId: s.ids.ali, eventId: s.eventId, dayId: foreign.days[0].id }))).toBe("DAY_NOT_FOUND");
  });

  it("unknown and unregistered people are not eligible", async () => {
    expect(await reason(checkCertificateEligibility({ participantId: "missing", eventId: s.eventId, dayId: s.days[0].id }))).toBe("PARTICIPANT_NOT_FOUND");
    const stranger = await db.participant.create({ data: { name: "Stranger", email: email("stranger") } });
    expect(await reason(checkCertificateEligibility({ participantId: stranger.id, eventId: s.eventId, dayId: s.days[0].id }))).toBe("NOT_REGISTERED");
  });

  it("switching day certificates off, or removing the template, makes everyone ineligible", async () => {
    const check = () => reason(checkCertificateEligibility({ participantId: s.ids.ali, eventId: s.eventId, dayId: s.days[0].id }));
    await updateCertificateSettings(host, s.eventId, { day: { enabled: false, templateId } });
    expect(await check()).toBe("CERTIFICATES_DISABLED");
    await db.event.update({ where: { id: s.eventId }, data: { certificateEnabled: true, certificateTemplateId: null } });
    expect(await check()).toBe("NO_TEMPLATE");
    await updateCertificateSettings(host, s.eventId, { day: { enabled: true, templateId } });
    expect(await check()).toBe("ELIGIBLE");
  });

  let day1: string;
  let day2: string;

  it("generates a certificate for the day, with its own ID, scope and stored PDF", async () => {
    const { certificate, created } = await generateCertificate({ participantId: s.ids.ali, eventId: s.eventId, dayId: s.days[0].id });
    day1 = certificate.certificateId;
    expect(created).toBe(true);
    expect(certificate).toMatchObject({ certificateType: "PARTICIPATION", dayId: s.days[0].id, scope: s.days[0].id, status: "GENERATED", daysAttended: null, totalDays: null });
    expect(certificate.certificateId).toMatch(/^CERT-[A-Z0-9]{2,6}-\d{4}-\d{6}-[A-Z0-9]{6}$/);
    const stored = await storage.get(certificate.fileKey);
    expect(Buffer.from(stored!.body.slice(0, 5)).toString()).toBe("%PDF-");
    expect(certificate.fileKey).toBe(`certificates/${s.eventId}/${certificate.certificateId}.pdf`);
    // Name + day label are drawn (the template has no attendance summary value for a day certificate).
    expect(await textDrawCount(stored!.body)).toBe(2);
    const audit = await db.auditLog.findFirstOrThrow({ where: { action: "CERTIFICATE_GENERATED", entityId: certificate.id } });
    expect(audit.metadata).toMatchObject({ kind: "DAY", dayNumber: 1, selfService: true });
  });

  it("is idempotent: asking again returns the same certificate", async () => {
    const again = await generateCertificate({ participantId: s.ids.ali, eventId: s.eventId, dayId: s.days[0].id });
    expect(again.created).toBe(false);
    expect(again.certificate.certificateId).toBe(day1);
    expect(await db.certificate.count({ where: { eventId: s.eventId, participantId: s.ids.ali, dayId: s.days[0].id } })).toBe(1);
  });

  it("each attended day gets its own certificate", async () => {
    const second = await generateCertificate({ participantId: s.ids.ali, eventId: s.eventId, dayId: s.days[1].id });
    day2 = second.certificate.certificateId;
    expect(second.created).toBe(true);
    expect(day2).not.toBe(day1);
    expect(await db.certificate.count({ where: { eventId: s.eventId, participantId: s.ids.ali, certificateType: "PARTICIPATION" } })).toBe(2);
  });

  it("refuses a day the person did not attend, and creates nothing", async () => {
    expect(await code(generateCertificate({ participantId: s.ids.sara, eventId: s.eventId, dayId: s.days[2].id }))).toBe("NOT_ELIGIBLE");
    expect(await code(generateCertificate({ participantId: s.ids.zoya, eventId: s.eventId, dayId: s.days[0].id }))).toBe("NOT_ELIGIBLE");
    expect(await code(generateCertificate({ participantId: s.ids.ali, eventId: s.eventId }))).toBe("NOT_ELIGIBLE"); // no day named
    expect(await db.certificate.count({ where: { participantId: { in: [s.ids.sara, s.ids.zoya] } } })).toBe(0);
  });

  it("creates exactly one certificate when the same request arrives four times at once", async () => {
    const results = await Promise.all(
      Array.from({ length: 4 }, () => generateCertificate({ participantId: s.ids.omar, eventId: s.eventId, dayId: s.days[2].id })),
    );
    expect(new Set(results.map((r) => r.certificate.certificateId)).size).toBe(1);
    expect(await db.certificate.count({ where: { eventId: s.eventId, participantId: s.ids.omar } })).toBe(1);
    // The losing requests left no stray file behind.
    const files = [...storage.files.keys()].filter((k) => k.startsWith(`certificates/${s.eventId}/`));
    expect(files).toHaveLength(await db.certificate.count({ where: { eventId: s.eventId } }));
  });

  it("revoking one day's certificate does not touch the other, and regeneration returns the revoked one", async () => {
    await revokeCertificate(host, day1, "test");
    expect((await verifyCertificate(day1))?.status).toBe("REVOKED");
    expect((await verifyCertificate(day2))?.status).toBe("VALID");
    const again = await generateCertificate({ participantId: s.ids.ali, eventId: s.eventId, dayId: s.days[0].id });
    expect(again.created).toBe(false);
    expect(again.certificate.status).toBe("REVOKED");
    expect(await code(revokeCertificate(other, day2))).toBe("NOT_FOUND");
  });

  it("public verification says which day, and exposes nothing private", async () => {
    const v = await verifyCertificate(day2);
    expect(v).toMatchObject({ status: "VALID", kind: "DAY", certificateType: "PARTICIPATION", dayNumber: 2, totalDays: 3, daysAttended: null, participantName: "ali Person" });
    expect(v?.dayDate?.toISOString().slice(0, 10)).toBe("2026-11-02");
    expect(Object.keys(v!).sort()).toEqual(
      ["certificateId", "certificateType", "dayDate", "dayLabel", "dayNumber", "daysAttended", "eventName", "issuedAt", "issuer", "kind", "participantName", "status", "totalDays"].sort(),
    );
    const text = JSON.stringify(v).toLowerCase();
    expect(text).not.toContain("@");
    expect(text).not.toContain(s.ids.ali.toLowerCase());
  });

  it("a one-day event needs no day, and its certificate carries the date only", async () => {
    const one = await setup("Single", 1, { ali: [0] });
    await updateCertificateSettings(host, one.eventId, { day: { enabled: true, templateId } });
    expect(await reason(checkCertificateEligibility({ participantId: one.ids.ali, eventId: one.eventId }))).toBe("ELIGIBLE");
    const { certificate } = await generateCertificate({ participantId: one.ids.ali, eventId: one.eventId });
    expect(certificate).toMatchObject({ certificateType: "PARTICIPATION", dayId: one.days[0].id });
    const v = await verifyCertificate(certificate.certificateId);
    expect(v).toMatchObject({ kind: "DAY", dayNumber: 1, totalDays: 1 });
    // Same result when the day is named explicitly.
    expect((await generateCertificate({ participantId: one.ids.ali, eventId: one.eventId, dayId: one.days[0].id })).created).toBe(false);
  });
});

describe("completion certificate", () => {
  let s: Awaited<ReturnType<typeof setup>>;

  it("setup: ali all 3 days, sara 2, omar 1, zoya none; completion on, every day required", async () => {
    s = await setup("Completion", 3, { ali: [0, 1, 2], sara: [0, 1], omar: [2] });
    await updateCertificateSettings(host, s.eventId, { day: { enabled: true, templateId }, completion: { enabled: true, templateId: completionTemplateId, minDays: null } });
  });

  const check = (who: string) => reason(checkCertificateEligibility({ participantId: s.ids[who], eventId: s.eventId, kind: "COMPLETION" }));

  it("with the default rule, only someone who attended every day is eligible, and the event need not be completed", async () => {
    expect(await check("ali")).toBe("ELIGIBLE");
    expect(await check("sara")).toBe("NOT_ENOUGH_DAYS");
    expect(await check("omar")).toBe("NOT_ENOUGH_DAYS");
    expect(await check("zoya")).toBe("NOT_ENOUGH_DAYS");
    expect((await db.event.findUniqueOrThrow({ where: { id: s.eventId } })).status).toBe("PUBLISHED");
  });

  it("is refused when switched off or without a template, even for someone who qualifies", async () => {
    await updateCertificateSettings(host, s.eventId, { completion: { enabled: false, templateId: completionTemplateId, minDays: null } });
    expect(await check("ali")).toBe("COMPLETION_DISABLED");
    await db.event.update({ where: { id: s.eventId }, data: { completionEnabled: true, completionTemplateId: null } });
    expect(await check("ali")).toBe("NO_COMPLETION_TEMPLATE");
    await updateCertificateSettings(host, s.eventId, { completion: { enabled: true, templateId: completionTemplateId, minDays: null } });
    expect(await check("ali")).toBe("ELIGIBLE");
  });

  it("is not offered for a one-day event", async () => {
    const one = await setup("Onlyone", 1, { ali: [0] });
    expect(await reason(checkCertificateEligibility({ participantId: one.ids.ali, eventId: one.eventId, kind: "COMPLETION" }))).toBe("COMPLETION_NOT_OFFERED");
    expect(await code(generateCertificate({ participantId: one.ids.ali, eventId: one.eventId, kind: "COMPLETION" }))).toBe("NOT_ELIGIBLE");
  });

  let completionId: string;

  it("generates the completion certificate with a snapshot of the days attended, drawn on the page", async () => {
    const { certificate, created } = await generateCertificate({ participantId: s.ids.ali, eventId: s.eventId, kind: "COMPLETION" });
    completionId = certificate.certificateId;
    expect(created).toBe(true);
    expect(certificate).toMatchObject({ certificateType: "COMPLETION", dayId: null, scope: "EVENT", daysAttended: 3, totalDays: 3 });
    // Name + "Attended 3 of 3 days" are drawn (no day label on a completion certificate).
    expect(await textDrawCount((await storage.get(certificate.fileKey))!.body)).toBe(2);
    const audit = await db.auditLog.findFirstOrThrow({ where: { action: "CERTIFICATE_GENERATED", entityId: certificate.id } });
    expect(audit.metadata).toMatchObject({ kind: "COMPLETION", dayNumber: null });
  });

  it("is idempotent and race-safe", async () => {
    const results = await Promise.all(Array.from({ length: 4 }, () => generateCertificate({ participantId: s.ids.ali, eventId: s.eventId, kind: "COMPLETION" })));
    expect(new Set(results.map((r) => r.certificate.certificateId))).toEqual(new Set([completionId]));
    expect(await db.certificate.count({ where: { eventId: s.eventId, participantId: s.ids.ali, certificateType: "COMPLETION" } })).toBe(1);
  });

  it("a person can hold day certificates and the completion certificate together", async () => {
    await generateCertificate({ participantId: s.ids.ali, eventId: s.eventId, dayId: s.days[0].id });
    await generateCertificate({ participantId: s.ids.ali, eventId: s.eventId, dayId: s.days[1].id });
    await generateCertificate({ participantId: s.ids.ali, eventId: s.eventId, dayId: s.days[2].id });
    expect(await db.certificate.count({ where: { eventId: s.eventId, participantId: s.ids.ali } })).toBe(4);
    expect(new Set((await db.certificate.findMany({ where: { eventId: s.eventId, participantId: s.ids.ali } })).map((c) => c.certificateId)).size).toBe(4);
  });

  it("refuses someone who did not attend enough days", async () => {
    expect(await code(generateCertificate({ participantId: s.ids.sara, eventId: s.eventId, kind: "COMPLETION" }))).toBe("NOT_ELIGIBLE");
    expect(await db.certificate.count({ where: { participantId: s.ids.sara, certificateType: "COMPLETION" } })).toBe(0);
  });

  it("verification shows what the certificate attests to", async () => {
    const v = await verifyCertificate(completionId);
    expect(v).toMatchObject({ kind: "COMPLETION", certificateType: "COMPLETION", daysAttended: 3, totalDays: 3, dayNumber: null, dayDate: null, status: "VALID" });
  });

  it("revoking the completion certificate leaves the day certificates valid", async () => {
    await revokeCertificate(host, completionId);
    expect((await verifyCertificate(completionId))?.status).toBe("REVOKED");
    const day = await db.certificate.findFirstOrThrow({ where: { eventId: s.eventId, participantId: s.ids.ali, certificateType: "PARTICIPATION" } });
    expect((await verifyCertificate(day.certificateId))?.status).toBe("VALID");
  });
});

describe("a lower minimum waits for the organizer to complete the event", () => {
  let s: Awaited<ReturnType<typeof setup>>;
  const check = (who: string) => reason(checkCertificateEligibility({ participantId: s.ids[who], eventId: s.eventId, kind: "COMPLETION" }));

  it("setup: at least 2 of 3 days", async () => {
    s = await setup("Minimum", 3, { ali: [0, 1, 2], sara: [0, 1], omar: [2] });
    await updateCertificateSettings(host, s.eventId, { completion: { enabled: true, templateId: completionTemplateId, minDays: 2 } });
  });

  it("meeting the minimum is not enough until the event is completed", async () => {
    expect(await check("sara")).toBe("EVENT_NOT_COMPLETED");
    expect(await check("ali")).toBe("EVENT_NOT_COMPLETED");
    expect(await check("omar")).toBe("NOT_ENOUGH_DAYS"); // 1 of the 2 needed
    expect(await code(generateCertificate({ participantId: s.ids.sara, eventId: s.eventId, kind: "COMPLETION" }))).toBe("NOT_ELIGIBLE");
  });

  it("once the event is completed, everyone who met the minimum can generate it, with their own count", async () => {
    await transitionEvent(host, s.eventId, "ONGOING");
    await transitionEvent(host, s.eventId, "COMPLETED");
    expect(await check("sara")).toBe("ELIGIBLE");
    expect(await check("omar")).toBe("NOT_ENOUGH_DAYS");
    const sara = await generateCertificate({ participantId: s.ids.sara, eventId: s.eventId, kind: "COMPLETION" });
    const ali = await generateCertificate({ participantId: s.ids.ali, eventId: s.eventId, kind: "COMPLETION" });
    expect(sara.certificate).toMatchObject({ daysAttended: 2, totalDays: 3 });
    expect(ali.certificate).toMatchObject({ daysAttended: 3, totalDays: 3 });
    expect(await verifyCertificate(sara.certificate.certificateId)).toMatchObject({ daysAttended: 2, totalDays: 3 });
  });
});

describe("what the participant portal shows", () => {
  let s: Awaited<ReturnType<typeof setup>>;

  it("setup: 3 days, ali all, sara days 1 and 2; check-in open on day 3", async () => {
    s = await setup("Portal", 3, { ali: [0, 1, 2], sara: [0, 1] });
    await updateCertificateSettings(host, s.eventId, { day: { enabled: true, templateId }, completion: { enabled: true, templateId: completionTemplateId, minDays: 2 } });
    await transitionEvent(host, s.eventId, "ONGOING");
  });

  const event = async (who: string, now = AFTER) => (await getEligibleEvents(s.ids[who], now)).find((e) => e.eventId === s.eventId)!;

  it("lists every day with its own state", async () => {
    const ali = await event("ali");
    expect(ali).toMatchObject({ multiDay: true, totalDays: 3 });
    expect(ali.days.map((d) => d.state)).toEqual(["AVAILABLE", "AVAILABLE", "AVAILABLE"]);
    const sara = await event("sara");
    expect(sara.days.map((d) => d.state)).toEqual(["AVAILABLE", "AVAILABLE", "ABSENT"]);
    expect((await event("zoya")).days.map((d) => d.state)).toEqual(["ABSENT", "ABSENT", "ABSENT"]);
  });

  it("days that have not happened yet are upcoming, not absent", async () => {
    expect((await event("zoya", BEFORE)).days.map((d) => d.state)).toEqual(["UPCOMING", "UPCOMING", "UPCOMING"]);
  });

  it("a day with check-in open shows it to people who have not checked in", async () => {
    await openAttendance(host, s.eventId, s.days[2].id);
    expect((await event("sara")).days[2].state).toBe("CHECKIN_OPEN");
    expect((await event("ali")).days[2].state).toBe("AVAILABLE"); // already checked in
    await closeAttendance(host, s.eventId);
  });

  it("the completion card explains where the person stands", async () => {
    expect((await event("zoya")).completion).toMatchObject({ state: "IN_PROGRESS", attended: 0, required: 2, total: 3, missing: 2 });
    expect((await event("sara")).completion).toMatchObject({ state: "WAITING_FOR_EVENT", attended: 2, required: 2, missing: 0 });
    await transitionEvent(host, s.eventId, "COMPLETED");
    expect((await event("sara")).completion).toMatchObject({ state: "AVAILABLE" });
    expect((await event("zoya")).completion).toMatchObject({ state: "IN_PROGRESS" });
  });

  it("generated and revoked certificates are shown, with their IDs", async () => {
    const d = await generateCertificate({ participantId: s.ids.ali, eventId: s.eventId, dayId: s.days[0].id });
    const c = await generateCertificate({ participantId: s.ids.ali, eventId: s.eventId, kind: "COMPLETION" });
    let ali = await event("ali");
    expect(ali.days[0]).toMatchObject({ state: "GENERATED", certificateId: d.certificate.certificateId });
    expect(ali.completion).toMatchObject({ state: "GENERATED", certificateId: c.certificate.certificateId });
    await revokeCertificate(host, d.certificate.certificateId);
    await revokeCertificate(host, c.certificate.certificateId);
    ali = await event("ali");
    expect(ali.days[0].state).toBe("REVOKED");
    expect(ali.completion?.state).toBe("REVOKED");
    expect(ali.days[1].state).toBe("AVAILABLE");
  });

  it("no completion card when the organizer did not turn it on, and attended-but-disabled days are 'not available'", async () => {
    await updateCertificateSettings(host, s.eventId, { day: { enabled: false, templateId }, completion: { enabled: false, templateId: completionTemplateId, minDays: 2 } });
    const sara = await event("sara");
    expect(sara.completion).toBeNull();
    expect(sara.days.map((d) => d.state)).toEqual(["NOT_AVAILABLE", "NOT_AVAILABLE", "ABSENT"]);
  });

  it("a one-day event looks like it always did", async () => {
    const one = await setup("Portalone", 1, { ali: [0] });
    await updateCertificateSettings(host, one.eventId, { day: { enabled: true, templateId } });
    const e = (await getEligibleEvents(one.ids.ali, AFTER)).find((x) => x.eventId === one.eventId)!;
    expect(e).toMatchObject({ multiDay: false, totalDays: 1, completion: null });
    expect(e.days.map((d) => d.state)).toEqual(["AVAILABLE"]);
  });
});

describe("statistics and listings by certificate kind", () => {
  it("count eligible and issued certificates by kind", async () => {
    const s = await setup("Stats", 3, { ali: [0, 1, 2], sara: [0, 1], omar: [2] });
    await updateCertificateSettings(host, s.eventId, { day: { enabled: true, templateId }, completion: { enabled: true, templateId: completionTemplateId, minDays: null } });
    await generateCertificate({ participantId: s.ids.ali, eventId: s.eventId, dayId: s.days[0].id });
    await generateCertificate({ participantId: s.ids.sara, eventId: s.eventId, dayId: s.days[1].id });
    await generateCertificate({ participantId: s.ids.ali, eventId: s.eventId, kind: "COMPLETION" });

    const st = await getEventStats(s.eventId);
    expect(st).toMatchObject({
      registered: 4,
      totalDays: 3,
      present: 3,
      attendedAllDays: 1,
      checkIns: 6,
      eligible: 3, // people who can get at least one day certificate
      completionEligible: 1, // only ali attended every day
      certificates: 3,
      dayCertificates: 2,
      completionCertificates: 1,
    });
  });

  it("the organizer's certificate list says which day each one is for", async () => {
    const s = await setup("Listing", 3, { ali: [0, 1, 2] });
    await updateCertificateSettings(host, s.eventId, { day: { enabled: true, templateId }, completion: { enabled: true, templateId: completionTemplateId, minDays: null } });
    await generateCertificate({ participantId: s.ids.ali, eventId: s.eventId, dayId: s.days[1].id });
    await generateCertificate({ participantId: s.ids.ali, eventId: s.eventId, kind: "COMPLETION" });
    const list = await listCertificates(host, { eventId: s.eventId });
    const byType = Object.fromEntries(list.items.map((c) => [c.certificateType, c]));
    expect(byType.PARTICIPATION.day?.dayNumber).toBe(2);
    expect(byType.PARTICIPATION.event._count.days).toBe(3);
    expect(byType.COMPLETION.day).toBeNull();
    expect((await listCertificates(other, { eventId: s.eventId })).total).toBe(0);
  });
});
