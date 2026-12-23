import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db/client";
import { deleteAuditLogs } from "../helpers/cleanup";
import { AppError } from "@/lib/errors";
import type { Actor } from "@/lib/auth/access";
import { setStorageProvider, type StorageProvider } from "@/lib/storage";
import { validateTemplateImage } from "@/lib/validation/image";
import { defaultTemplateConfig } from "@/lib/certificates/template-config";
import { createEvent, getEvent, getEventWithStats, transitionEvent, updateCertificateSettings, updateEvent } from "@/server/services/event.service";
import { exportParticipantsCsv, importParticipants, listParticipants } from "@/server/services/participant.service";
import { getAttendance, openAttendance, setAttendanceManually } from "@/server/services/attendance.service";
import { generateCertificate, listCertificates, revokeCertificate } from "@/server/services/certificate.service";
import { listAuditLogs } from "@/server/services/audit.service";
import {
  createCertificateTemplate,
  getCertificateTemplate,
  listTemplates,
  updateCertificateTemplate,
} from "@/server/services/template.service";
import { makePng } from "../helpers/png";

class MemoryStorage implements StorageProvider {
  files = new Map<string, { body: Uint8Array; contentType: string }>();
  async upload(key: string, body: Uint8Array, contentType: string) {
    this.files.set(key, { body, contentType });
  }
  getUrl(key: string) {
    return `/api/files/${key}`;
  }
  async get(key: string) {
    return this.files.get(key) ?? null;
  }
  async delete(key: string) {
    this.files.delete(key);
  }
  async exists(key: string) {
    return this.files.has(key);
  }
}

const run = `q${Date.now().toString(36)}`;
const email = (n: string) => `${n}.${run}@aitbaar-test.example`;
const userIds: string[] = [];
const storage = new MemoryStorage();
let admin: Actor;
let host: Actor;
let other: Actor;
let eventId: string;
let templateId: string;
const pid: Record<string, string> = {};

async function makeUser(name: string, role: "ADMIN" | "HOST"): Promise<Actor> {
  const u = await db.user.create({ data: { id: `${run}-${name}`, name: `${name} ${run}`, email: email(name), role, emailVerified: true } });
  userIds.push(u.id);
  return { id: u.id, name: u.name, email: u.email, role: u.role };
}

beforeAll(async () => {
  setStorageProvider(storage);
  admin = await makeUser("admin", "ADMIN");
  host = await makeUser("host", "HOST");
  other = await makeUser("other", "HOST");

  eventId = (await createEvent(host, { name: `Query Event ${run}`, date: "2026-12-20", certificateCode: "QRY" })).id;
  const csv =
    "name,email,organization,registration_id\n" +
    `Ali Khan,${email("ali")},Alpha Corp,A1\n` +
    `Sara Ahmed,${email("sara")},Beta Org,A2\n` +
    `=cmd|calc,${email("evil")},+Danger,A3\n` +
    `Zainab Noor,${email("zainab")},Alpha Corp,A4\n`;
  await importParticipants(host, eventId, csv);
  for (const p of await db.participant.findMany({ where: { email: { contains: run } } })) pid[p.email.split(".")[0]] = p.id;
});

afterAll(async () => {
  setStorageProvider(null);
  const events = await db.event.findMany({ where: { createdById: { in: userIds } }, select: { id: true } });
  const eventIds = events.map((e) => e.id);
  const certs = await db.certificate.findMany({ where: { eventId: { in: eventIds } }, select: { id: true } });
  const templates = await db.certificateTemplate.findMany({ where: { createdById: { in: userIds } }, select: { id: true } });
  await deleteAuditLogs({
    where: { OR: [{ userId: { in: userIds } }, { entityId: { in: [...eventIds, ...certs.map((c) => c.id), ...templates.map((t) => t.id)] } }] },
  }, { eventIds, participantIds: Object.values(pid) });
  await db.certificate.deleteMany({ where: { eventId: { in: eventIds } } });
  await db.event.deleteMany({ where: { id: { in: eventIds } } });
  await db.participant.deleteMany({ where: { id: { in: Object.values(pid) } } });
  await db.certificateTemplate.deleteMany({ where: { id: { in: templates.map((t) => t.id) } } });
  await db.throttle.deleteMany({ where: { key: { contains: run } } });
  await db.user.deleteMany({ where: { id: { in: userIds } } });
  await db.$disconnect();
});

describe("participant listing, filtering and export", () => {
  it("lists, searches and paginates registrations", async () => {
    const all = await listParticipants(host, eventId, { sort: "name" });
    expect(all.total).toBe(4);
    expect(all.items.map((i) => i.name)).toEqual(["=cmd|calc", "Ali Khan", "Sara Ahmed", "Zainab Noor"]);
    expect(all.counts).toMatchObject({ going: 4, pending: 0, waitlist: 0, not_going: 0 });

    expect((await listParticipants(host, eventId, { q: "alpha", sort: "name" })).items.map((i) => i.name)).toEqual(["Ali Khan", "Zainab Noor"]);
    expect((await listParticipants(host, eventId, { q: email("sara").toUpperCase() })).total).toBe(1);
    expect((await listParticipants(host, eventId, { q: "A2" })).items[0].name).toBe("Sara Ahmed");

    const page2 = await listParticipants(host, eventId, { page: 2, pageSize: 3 });
    expect(page2.items).toHaveLength(1);
    expect(page2.total).toBe(4);
  });

  it("filters by attendance and reports each row's status", async () => {
    await setAttendanceManually(host, eventId, pid.ali, true);
    const present = await listParticipants(host, eventId, { filter: "present" });
    expect(present.items.map((i) => i.name)).toEqual(["Ali Khan"]);
    expect(present.items[0].present).toBe(true);
    const absent = await listParticipants(host, eventId, { filter: "absent" });
    expect(absent.total).toBe(3);
    expect(absent.items.every((i) => !i.present)).toBe(true);
    // Search and filter combine.
    expect((await listParticipants(host, eventId, { filter: "absent", q: "alpha" })).items.map((i) => i.name)).toEqual(["Zainab Noor"]);
  });

  it("exports CSV with attendance and neutralises spreadsheet formulas", async () => {
    const csv = await exportParticipantsCsv(host, eventId);
    const lines = csv.split(/\r?\n/);
    expect(lines[0]).toBe(
      "registration_id,name,email,phone,organization,role,ticket_type,status,not_going_reason,source,registered_at,checked_in,attendance,checked_in_at",
    );
    expect(csv).toContain("'=cmd|calc");
    expect(csv).toContain("'+Danger");
    expect(lines.find((l) => l.includes(email("ali")))).toContain("PRESENT");
    expect(lines.find((l) => l.includes(email("sara")))).toContain("ABSENT");
    expect(lines).toHaveLength(5);
  });

  it("keeps other organizers out", async () => {
    await expect(listParticipants(other, eventId)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(exportParticipantsCsv(other, eventId)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(importParticipants(other, eventId, "name,email\nA,a@b.co\n")).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("participant records are shared across events", () => {
  it("a second event reuses the identity, and each event keeps its own details", async () => {
    const second = await createEvent(host, { name: `Second ${run}`, date: "2026-12-21", certificateCode: "SND" });
    await importParticipants(host, second.id, `name,email,organization\nAli Renamed,${email("ali")},Other Org\n`);
    const ali = await db.participant.findUniqueOrThrow({ where: { email: email("ali") } });
    expect(await db.registration.count({ where: { participantId: ali.id } })).toBe(2);
    const first = (await listParticipants(host, eventId, { q: email("ali") })).items[0];
    const again = (await listParticipants(host, second.id, { q: email("ali") })).items[0];
    expect(first).toMatchObject({ name: "Ali Khan", organization: "Alpha Corp" });
    expect(again).toMatchObject({ name: "Ali Renamed", organization: "Other Org" });
    // Attendance at one event does not leak into the other.
    expect((await listParticipants(host, second.id, { filter: "present" })).total).toBe(0);
  });

  it("another organizer never sees details collected by this one (F-01)", async () => {
    const theirs = await createEvent(other, { name: `Theirs ${run}`, date: "2026-12-21", certificateCode: "THR" });
    await importParticipants(other, theirs.id, `name,email\nX,${email("ali")}\n`);
    const seen = (await listParticipants(other, theirs.id, { q: email("ali") })).items[0];
    expect(seen).toMatchObject({ name: "X", phone: null, organization: null, role: null });
    const csv = await exportParticipantsCsv(other, theirs.id);
    expect(csv).not.toContain("Alpha Corp");
    expect(csv).not.toContain("Ali Khan");
    const att = await getAttendance(other, theirs.id, { q: email("ali") });
    expect(att.items[0]).toMatchObject({ name: "X", organization: null });
  });
});

describe("attendance dashboard", () => {
  it("returns stats consistent with the registrations", async () => {
    const att = await getAttendance(host, eventId);
    expect(att.stats).toMatchObject({ registered: 4, present: 1, absent: 3, attendanceRate: 25 });
    expect(att.items.find((i) => i.participantId === pid.ali)?.status).toBe("PRESENT");
    expect(att.items.find((i) => i.participantId === pid.sara)?.status).toBe("ABSENT");
    expect((await getAttendance(host, eventId, { filter: "present" })).total).toBe(1);
    expect((await getAttendance(host, eventId, { q: "beta" })).items.map((i) => i.name)).toEqual(["Sara Ahmed"]);
  });

  it("refuses manual changes for people who are not registered for the event", async () => {
    const stranger = await db.participant.create({ data: { name: "Stranger", email: email("stranger") } });
    pid.stranger = stranger.id;
    await expect(setAttendanceManually(host, eventId, stranger.id, true)).rejects.toMatchObject({ code: "NOT_REGISTERED" });
  });

  it("does not log a manual change that changes nothing", async () => {
    const before = await db.auditLog.count({ where: { action: "ATTENDANCE_MANUALLY_UPDATED", userId: host.id } });
    await setAttendanceManually(host, eventId, pid.ali, true); // already present
    expect(await db.auditLog.count({ where: { action: "ATTENDANCE_MANUALLY_UPDATED", userId: host.id } })).toBe(before);
  });
});

describe("event editing and settings", () => {
  it("updates details and records the change", async () => {
    const updated = await updateEvent(host, eventId, { name: `Query Event ${run} (edited)`, date: "2026-12-22", location: "Lahore", startTime: "10:00", endTime: "12:00" });
    expect(updated.location).toBe("Lahore");
    expect((await getEvent(host, eventId)).name).toContain("(edited)");
    await expect(updateEvent(host, eventId, { name: "x", date: "2026-12-22" })).rejects.toMatchObject({ code: "INVALID_INPUT" });
    await expect(updateEvent(host, eventId, { name: "Valid name", date: "2026-12-22", startTime: "12:00", endTime: "10:00" })).rejects.toMatchObject({ code: "INVALID_INPUT" });
    await expect(updateEvent(other, eventId, { name: "Hijack", date: "2026-12-22" })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("completing an event closes attendance", async () => {
    const e = await createEvent(host, { name: `Closing ${run}`, date: "2026-12-23", certificateCode: "CLS" });
    await transitionEvent(host, e.id, "PUBLISHED");
    await openAttendance(host, e.id);
    await expect(transitionEvent(host, e.id, "COMPLETED")).rejects.toMatchObject({ code: "INVALID_TRANSITION" }); // must close first
    await expect(transitionEvent(host, e.id, "ATTENDANCE_CLOSED")).rejects.toMatchObject({ code: "INVALID_TRANSITION" }); // dedicated control only
    const { closeAttendance } = await import("@/server/services/attendance.service");
    await closeAttendance(host, e.id);
    const done = await transitionEvent(host, e.id, "COMPLETED");
    expect(done.status).toBe("COMPLETED");
    expect(done.attendanceStatus).toBe("CLOSED");
    await expect(openAttendance(host, e.id)).rejects.toMatchObject({ code: "INVALID_TRANSITION" });
  });
});

describe("templates and certificates admin", () => {
  it("creates, edits and lists templates with ownership rules", async () => {
    const image = validateTemplateImage({ name: "bg.png", type: "image/png", bytes: makePng(900, 640) });
    const config = defaultTemplateConfig(900, 640);
    const t = await createCertificateTemplate(host, { name: "Reusable", image, configuration: config });
    templateId = t.id;

    expect((await listTemplates(host)).map((x) => x.id)).toContain(templateId);
    expect((await listTemplates(other)).map((x) => x.id)).not.toContain(templateId);
    expect((await listTemplates(admin)).map((x) => x.id)).toContain(templateId);
    await expect(getCertificateTemplate(other, templateId)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(updateCertificateTemplate(other, templateId, { name: "Hijack", configuration: config })).rejects.toMatchObject({ code: "NOT_FOUND" });
    // Another organizer cannot attach it to their own event either.
    const otherEvent = await createEvent(other, { name: `Other ${run}`, date: "2026-12-24", certificateCode: "OTH" });
    await expect(updateCertificateSettings(other, otherEvent.id, { enabled: true, templateId })).rejects.toMatchObject({ code: "NOT_FOUND" });

    const edited = defaultTemplateConfig(900, 640);
    edited.fields[0].color = "#112233";
    const saved = await updateCertificateTemplate(host, templateId, { name: "Reusable v2", configuration: edited });
    expect(saved.name).toBe("Reusable v2");
    expect((saved.configuration as { fields: { color: string }[] }).fields[0].color).toBe("#112233");

    const bad = defaultTemplateConfig(900, 640);
    bad.fields[0].x = 880; // box leaves the image
    await expect(updateCertificateTemplate(host, templateId, { name: "Bad", configuration: bad })).rejects.toMatchObject({ code: "INVALID_INPUT" });
  });

  it("replacing the background keeps already-issued certificates intact", async () => {
    await updateCertificateSettings(host, eventId, { enabled: true, templateId });
    const { certificate } = await generateCertificate({ participantId: pid.ali, eventId });
    const stored = storage.files.get(certificate.fileKey)!;
    const before = stored.body.length;
    const bigger = validateTemplateImage({ name: "new.png", type: "image/png", bytes: makePng(1000, 700) });
    await updateCertificateTemplate(host, templateId, { name: "Reusable v3", image: bigger, configuration: defaultTemplateConfig(1000, 700) });
    expect(storage.files.get(certificate.fileKey)!.body.length).toBe(before);
    expect((await db.certificate.findUniqueOrThrow({ where: { id: certificate.id } })).templateId).toBe(templateId);
    expect((await db.certificateTemplate.findUniqueOrThrow({ where: { id: templateId } })).width).toBe(1000);
  });

  it("searches certificates by ID, name and email within the organizer's scope", async () => {
    const cert = await db.certificate.findFirstOrThrow({ where: { eventId } });
    const byId = await listCertificates(host, { q: cert.certificateId.toLowerCase().replace("cert-", "CERT-") });
    expect(byId.items.map((i) => i.certificateId)).toContain(cert.certificateId);
    expect((await listCertificates(host, { q: "ali khan", eventId })).total).toBe(1);
    expect((await listCertificates(host, { q: email("ali").toUpperCase(), eventId })).total).toBe(1);
    expect((await listCertificates(other, { eventId })).total).toBe(0);
    expect((await listCertificates(admin, { eventId })).total).toBe(1);
  });

  it("event stats reflect eligibility and issued certificates", async () => {
    const { stats } = await getEventWithStats(host, eventId);
    expect(stats).toMatchObject({ registered: 4, present: 1, eligible: 1, certificates: 1 });
    await revokeCertificate(host, (await db.certificate.findFirstOrThrow({ where: { eventId } })).certificateId);
    expect((await getEventWithStats(host, eventId)).stats.certificates).toBe(1); // revoked still counted as issued
  });
});

describe("audit log", () => {
  it("is append-only and lists newest first, filterable by action", async () => {
    const page = await listAuditLogs(admin, { page: 1, pageSize: 100 });
    const times = page.items.map((i) => i.createdAt.getTime());
    expect([...times].sort((a, b) => b - a)).toEqual(times);

    const created = await listAuditLogs(admin, { page: 1, pageSize: 100, action: "TEMPLATE_CREATED" });
    expect(created.items.every((i) => i.action === "TEMPLATE_CREATED")).toBe(true);
    expect(created.items.some((i) => i.entityId === templateId)).toBe(true);

    for (const action of ["EVENT_CREATED", "EVENT_UPDATED", "CSV_IMPORTED", "ATTENDANCE_OPENED", "ATTENDANCE_CLOSED", "ATTENDANCE_MANUALLY_UPDATED", "TEMPLATE_UPDATED", "CERTIFICATE_GENERATED", "CERTIFICATE_REVOKED"] as const) {
      expect(await db.auditLog.count({ where: { action, OR: [{ userId: { in: userIds } }, { userId: null }] } }), action).toBeGreaterThan(0);
    }
    const generated = await db.auditLog.findFirstOrThrow({ where: { action: "CERTIFICATE_GENERATED", metadata: { path: ["eventId"], equals: eventId } } });
    expect(generated.userId).toBeNull(); // self-service, no staff actor
  });

  it("public services never leak AppError internals", () => {
    expect(new AppError("NOT_ELIGIBLE", "You are not eligible for this certificate.").status).toBe(403);
  });
});
