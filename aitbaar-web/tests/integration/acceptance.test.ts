import { deflateSync } from "node:zlib";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db/client";
import { deleteAuditLogs } from "../helpers/cleanup";
import { AppError } from "@/lib/errors";
import { setStorageProvider, type StorageProvider } from "@/lib/storage";
import { validateTemplateImage } from "@/lib/validation/image";
import { defaultTemplateConfig } from "@/lib/certificates/template-config";
import type { Actor } from "@/lib/auth/access";
import { assertEventAccess } from "@/lib/auth/access";
import { createEvent, transitionEvent, updateCertificateSettings } from "@/server/services/event.service";
import { importParticipants, previewParticipantImport } from "@/server/services/participant.service";
import { closeAttendance, markAttendance, openAttendance, setAttendanceManually } from "@/server/services/attendance.service";
import { createCertificateTemplate } from "@/server/services/template.service";
import {
  checkCertificateEligibility,
  generateCertificate,
  getCertificateFile,
  getEligibleEvents,
  revokeCertificate,
  verifyCertificate,
} from "@/server/services/certificate.service";
import {
  getParticipantFromToken,
  requestParticipantOtp,
  verifyParticipantOtp,
} from "@/server/services/participant-access.service";

// ───────── helpers ─────────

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

function crc32(buf: Buffer): number {
  let c = ~0;
  for (const byte of buf) {
    c ^= byte;
    for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
  }
  return ~c >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
/** A valid white RGB PNG of the requested size. */
function makePng(width: number, height: number): Uint8Array {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(width * 3, 255)]);
  const raw = Buffer.concat(Array.from({ length: height }, () => row));
  return new Uint8Array(
    Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      chunk("IHDR", ihdr),
      chunk("IDAT", deflateSync(raw)),
      chunk("IEND", Buffer.alloc(0)),
    ]),
  );
}

async function expectCode(promise: Promise<unknown>, code: string) {
  const err = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(err, `expected AppError ${code}`).toBeInstanceOf(AppError);
  expect((err as AppError).code).toBe(code);
}

// ───────── scenario ─────────

const run = `it${Date.now().toString(36)}`;
const email = (n: string) => `${n}.${run}@aitbaar-test.example`;
let n = 0;
const ip = () => `test-${run}-${n++}`;

const storage = new MemoryStorage();
let admin: Actor;
let host: Actor;
let otherHost: Actor;
let eventId: string;
let token: string;
let templateId: string;
const participantIds: Record<string, string> = {};
const createdUserIds: string[] = [];

async function makeUser(name: string, role: "ADMIN" | "HOST"): Promise<Actor> {
  const id = `${run}-${name}`;
  const u = await db.user.create({ data: { id, name, email: email(name), role, emailVerified: true } });
  createdUserIds.push(u.id);
  return { id: u.id, name: u.name, email: u.email, role: u.role };
}

beforeAll(async () => {
  setStorageProvider(storage);
  admin = await makeUser("admin", "ADMIN");
  host = await makeUser("host", "HOST");
  otherHost = await makeUser("otherhost", "HOST");
});

afterAll(async () => {
  setStorageProvider(null);
  const events = await db.event.findMany({ where: { createdById: { in: createdUserIds } }, select: { id: true } });
  const eventIds = events.map((e) => e.id);
  const certs = await db.certificate.findMany({ where: { eventId: { in: eventIds } }, select: { id: true } });
  const templates = await db.certificateTemplate.findMany({ where: { createdById: { in: createdUserIds } }, select: { id: true } });
  await deleteAuditLogs({
    where: {
      OR: [
        { userId: { in: createdUserIds } },
        { entityId: { in: [...eventIds, ...certs.map((c) => c.id), ...templates.map((t) => t.id)] } },
      ],
    },
  }, {
    eventIds,
    participantIds: (await db.participant.findMany({ where: { email: { endsWith: "@aitbaar-test.example" }, registrations: { some: { eventId: { in: eventIds } } } }, select: { id: true } })).map((p) => p.id),
  });
  await db.certificate.deleteMany({ where: { eventId: { in: eventIds } } });
  await db.event.deleteMany({ where: { id: { in: eventIds } } });
  await db.participant.deleteMany({ where: { email: { endsWith: "@aitbaar-test.example" }, id: { in: Object.values(participantIds) } } });
  await db.certificateTemplate.deleteMany({ where: { id: { in: templates.map((t) => t.id) } } });
  await db.participantAccess.deleteMany({ where: { email: { contains: run } } });
  await db.throttle.deleteMany({ where: { key: { contains: run } } });
  await db.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await db.$disconnect();
});

describe("Aitbaar acceptance scenario", () => {
  it("creates an event with a unique random attendance token and audit entry", async () => {
    const event = await createEvent(host, { name: "Hack Day 2026", date: "2026-10-24", location: "Karachi", certificateCode: "HKD" });
    eventId = event.id;
    token = event.attendanceToken;
    expect(token).toMatch(/^[A-Za-z0-9]{10}$/);
    expect(event.status).toBe("DRAFT");
    expect(event.attendanceStatus).toBe("CLOSED");
    expect(await db.auditLog.count({ where: { action: "EVENT_CREATED", entityId: eventId } })).toBe(1);
  });

  it("enforces event authorization", async () => {
    await expect(assertEventAccess(host, eventId)).resolves.toBeUndefined();
    await expect(assertEventAccess(admin, eventId)).resolves.toBeUndefined();
    await expectCode(assertEventAccess(otherHost, eventId), "NOT_FOUND");
    await expectCode(openAttendance(otherHost, eventId), "NOT_FOUND");
  });

  it("previews then imports participants from CSV", async () => {
    const csv =
      "name,email,registration_id,organization\n" +
      `Ali Khan,${email("ali").toUpperCase()},R-1,Zeppelin\n` +
      `Sara Ahmed,${email("sara")},R-2,Zeppelin\n` +
      `Muhammad Adnan Sultan,${email("muhammad")},R-3,Zeppelin\n` +
      `Bad Row,not-an-email,R-4,\n` +
      `Ali Again,${email("ali")},R-5,\n`;

    const preview = await previewParticipantImport(host, eventId, csv);
    expect(preview.summary).toMatchObject({ total: 5, valid: 3, invalid: 1, duplicates: 1 });
    expect(await db.registration.count({ where: { eventId } })).toBe(0); // preview writes nothing

    const result = await importParticipants(host, eventId, csv);
    expect(result).toMatchObject({ total: 5, valid: 3, invalid: 1, imported: 3 });
    expect(await db.registration.count({ where: { eventId } })).toBe(3);

    for (const p of await db.participant.findMany({ where: { email: { contains: run } } })) {
      participantIds[p.email.split(".")[0]] = p.id;
      expect(p.email).toBe(p.email.toLowerCase()); // normalized
    }

    // Re-importing the same file is a no-op.
    const again = await importParticipants(host, eventId, csv);
    expect(again.imported).toBe(0);
    expect(await db.registration.count({ where: { eventId } })).toBe(3);
  });

  it("rejects an unsupported CSV", async () => {
    await expectCode(importParticipants(host, eventId, "name\nAli\n"), "INVALID_INPUT");
  });

  it("sets up a certificate template and enables certificates", async () => {
    const image = validateTemplateImage({ name: "bg.png", type: "image/png", bytes: makePng(900, 640) });
    const template = await createCertificateTemplate(host, {
      name: "Participation",
      image,
      configuration: defaultTemplateConfig(image.width, image.height),
    });
    templateId = template.id;
    expect(await storage.exists(template.imageKey)).toBe(true);
    await expectCode(updateCertificateSettings(host, eventId, { enabled: true, templateId: null }), "INVALID_INPUT");
    await updateCertificateSettings(host, eventId, { enabled: true, templateId });
  });

  it("rejects non-image uploads even with an image extension", () => {
    expect(() =>
      validateTemplateImage({ name: "x.png", type: "image/png", bytes: new TextEncoder().encode("<script>alert(1)</script>") }),
    ).toThrow(AppError);
  });

  it("blocks check-in before attendance is open, and blocks illegal status jumps", async () => {
    await expectCode(markAttendance(token, email("ali"), { ip: ip() }), "ATTENDANCE_CLOSED");
    await expectCode(openAttendance(host, eventId), "INVALID_TRANSITION"); // DRAFT cannot open
    await transitionEvent(host, eventId, "PUBLISHED");
    await expectCode(transitionEvent(host, eventId, "COMPLETED"), "INVALID_TRANSITION");
  });

  it("registration is not attendance: nobody is eligible before check-in", async () => {
    await openAttendance(host, eventId);
    for (const who of ["ali", "sara", "muhammad"]) {
      const r = await checkCertificateEligibility({ participantId: participantIds[who], eventId });
      expect(r).toEqual({ eligible: false, reason: "NOT_ATTENDED" });
    }
  });

  it("lets registered participants check in, once", async () => {
    expect(await markAttendance(token, `  ${email("ali").toUpperCase()} `, { ip: ip() })).toMatchObject({ eventName: "Hack Day 2026" });
    await markAttendance(token, email("sara"), { ip: ip() });
    await expectCode(markAttendance(token, email("ali"), { ip: ip() }), "ALREADY_CHECKED_IN");
    expect(await db.attendance.count({ where: { eventId } })).toBe(2);
  });

  it("rejects unregistered emails, bad emails and bad tokens", async () => {
    await expectCode(markAttendance(token, email("stranger"), { ip: ip() }), "NOT_REGISTERED");
    await expectCode(markAttendance(token, "nope", { ip: ip() }), "INVALID_INPUT");
    await expectCode(markAttendance("doesNotExist1", email("ali"), { ip: ip() }), "ATTENDANCE_INVALID_LINK");
    await expectCode(markAttendance("../etc", email("ali"), { ip: ip() }), "ATTENDANCE_INVALID_LINK");
  });

  it("rate limits repeated check-in attempts from one address", async () => {
    const same = ip();
    let limited = false;
    for (let i = 0; i < 12; i++) {
      try {
        await markAttendance(token, email("stranger"), { ip: same });
      } catch (e) {
        if (e instanceof AppError && e.code === "RATE_LIMITED") limited = true;
      }
    }
    expect(limited).toBe(true);
  });

  it("does not allow attendance for someone registered only at another event", async () => {
    const other = await createEvent(host, { name: "Other Event", date: "2026-11-01", certificateCode: "OTH" });
    await transitionEvent(host, other.id, "PUBLISHED");
    await openAttendance(host, other.id);
    await expectCode(markAttendance(other.attendanceToken, email("ali"), { ip: ip() }), "NOT_REGISTERED");
  });

  it("closes attendance and rejects late check-ins", async () => {
    await closeAttendance(host, eventId);
    await expectCode(markAttendance(token, email("muhammad"), { ip: ip() }), "ATTENDANCE_CLOSED");
  });

  it("computes eligibility on the server", async () => {
    expect(await checkCertificateEligibility({ participantId: participantIds.ali, eventId })).toMatchObject({ eligible: true });
    expect(await checkCertificateEligibility({ participantId: participantIds.sara, eventId })).toMatchObject({ eligible: true });
    expect(await checkCertificateEligibility({ participantId: participantIds.muhammad, eventId })).toEqual({
      eligible: false,
      reason: "NOT_ATTENDED",
    });
    expect(await checkCertificateEligibility({ participantId: "missing", eventId })).toEqual({
      eligible: false,
      reason: "PARTICIPANT_NOT_FOUND",
    });
  });

  it("rejects certificate generation for an absent participant", async () => {
    await expectCode(generateCertificate({ participantId: participantIds.muhammad, eventId }), "NOT_ELIGIBLE");
    expect(await db.certificate.count({ where: { participantId: participantIds.muhammad } })).toBe(0);
  });

  it("lists absent events without offering generation", async () => {
    // A one-day event has one day and no completion certificate, so it looks exactly as before.
    const muhammad = (await getEligibleEvents(participantIds.muhammad, new Date("2027-01-01"))).find((e) => e.eventId === eventId);
    expect(muhammad).toMatchObject({ multiDay: false, totalDays: 1, completion: null });
    expect(muhammad?.days.map((d) => d.state)).toEqual(["ABSENT"]);
    const ali = (await getEligibleEvents(participantIds.ali)).find((e) => e.eventId === eventId);
    expect(ali?.days.map((d) => d.state)).toEqual(["AVAILABLE"]);
  });

  let aliCertificateId: string;

  it("generates and stores a certificate for an eligible participant", async () => {
    const { certificate, created } = await generateCertificate({ participantId: participantIds.ali, eventId });
    aliCertificateId = certificate.certificateId;
    expect(created).toBe(true);
    // The random check part means IDs cannot be listed by counting (F-04).
    expect(certificate.certificateId).toMatch(/^CERT-HKD-\d{4}-\d{6}-[A-Z0-9]{6}$/);
    expect(certificate.status).toBe("GENERATED");
    const stored = await storage.get(certificate.fileKey);
    expect(stored).not.toBeNull();
    expect(Buffer.from(stored!.body.slice(0, 5)).toString()).toBe("%PDF-");
    expect(certificate.fileKey).toBe(`certificates/${eventId}/${certificate.certificateId}.pdf`);
  });

  it("is idempotent: generating again returns the existing certificate", async () => {
    const again = await generateCertificate({ participantId: participantIds.ali, eventId });
    expect(again.created).toBe(false);
    expect(again.certificate.certificateId).toBe(aliCertificateId);
    expect(await db.certificate.count({ where: { eventId, participantId: participantIds.ali } })).toBe(1);
  });

  it("creates exactly one certificate under concurrent requests", async () => {
    const results = await Promise.all(
      Array.from({ length: 4 }, () => generateCertificate({ participantId: participantIds.sara, eventId })),
    );
    expect(new Set(results.map((r) => r.certificate.certificateId)).size).toBe(1);
    expect(await db.certificate.count({ where: { eventId, participantId: participantIds.sara } })).toBe(1);
    // Losing requests do not leave orphan files behind.
    const keys = [...storage.files.keys()].filter((k) => k.startsWith(`certificates/${eventId}/`));
    expect(keys.length).toBe(2);
  });

  it("verifies publicly without exposing private data", async () => {
    const v = await verifyCertificate(aliCertificateId);
    expect(v).toMatchObject({
      status: "VALID",
      participantName: "Ali Khan",
      eventName: "Hack Day 2026",
      certificateType: "PARTICIPATION",
    });
    const serialized = JSON.stringify(v).toLowerCase();
    expect(serialized).not.toContain("@");
    expect(serialized).not.toContain(participantIds.ali.toLowerCase());
    // Public fields only. The day and completion details are about the certificate, never about the person.
    expect(Object.keys(v!).sort()).toEqual(
      ["certificateId", "certificateType", "dayDate", "dayLabel", "dayNumber", "daysAttended", "eventName", "issuedAt", "issuer", "kind", "participantName", "status", "totalDays"].sort(),
    );
    expect(v).toMatchObject({ kind: "DAY", dayNumber: 1, totalDays: 1, daysAttended: null });
    // The issuing organizer is named, so a certificate cannot pass as vouched for by Aitbaar itself (F-03).
    expect(v!.issuer).toMatchObject({ suspended: false });
    expect(v!.issuer.name.length).toBeGreaterThan(0);
    expect(Object.keys(v!.issuer).sort()).toEqual(["name", "slug", "suspended"]);
    // Knowing the sequence is not enough: without the right check part there is nothing to find.
    expect(await verifyCertificate(aliCertificateId.replace(/-[A-Z0-9]{6}$/, "-ZZZZZZ"))).toBeNull();
    expect(await verifyCertificate(aliCertificateId.replace(/-[A-Z0-9]{6}$/, ""))).toBeNull();
    expect(await verifyCertificate("CERT-XXX-2026-999999")).toBeNull();
    expect(await verifyCertificate("garbage")).toBeNull();
    expect((await verifyCertificate(aliCertificateId.toLowerCase()))?.status).toBe("VALID");
  });

  it("revokes without deleting, and verification reports it", async () => {
    await expectCode(revokeCertificate(otherHost, aliCertificateId), "NOT_FOUND");
    await revokeCertificate(admin, aliCertificateId, "test");
    expect((await verifyCertificate(aliCertificateId))?.status).toBe("REVOKED");
    expect(await db.certificate.count({ where: { certificateId: aliCertificateId } })).toBe(1);
    await expectCode(getCertificateFile(aliCertificateId), "CERTIFICATE_REVOKED");
    // A revoked certificate is still returned (not regenerated) when the participant asks again.
    const again = await generateCertificate({ participantId: participantIds.ali, eventId });
    expect(again.created).toBe(false);
    expect(again.certificate.status).toBe("REVOKED");
    expect(await db.auditLog.count({ where: { action: "CERTIFICATE_REVOKED" } })).toBeGreaterThan(0);
  });

  it("records manual attendance corrections in the audit log", async () => {
    await setAttendanceManually(host, eventId, participantIds.muhammad, true);
    expect(await checkCertificateEligibility({ participantId: participantIds.muhammad, eventId })).toMatchObject({ eligible: true });
    await setAttendanceManually(host, eventId, participantIds.muhammad, false);
    expect(await checkCertificateEligibility({ participantId: participantIds.muhammad, eventId })).toMatchObject({ eligible: false });
    const logs = await db.auditLog.count({ where: { action: "ATTENDANCE_MANUALLY_UPDATED", userId: host.id } });
    expect(logs).toBe(2);
  });

  it("disabled certificates make everyone ineligible", async () => {
    await updateCertificateSettings(host, eventId, { enabled: false, templateId });
    expect(await checkCertificateEligibility({ participantId: participantIds.sara, eventId })).toEqual({
      eligible: false,
      reason: "CERTIFICATES_DISABLED",
    });
    await updateCertificateSettings(host, eventId, { enabled: true, templateId });
  });
});

describe("participant identity verification (OTP)", () => {
  it("does not reveal whether an email is registered", async () => {
    const known = await requestParticipantOtp(email("ali"), { ip: ip() });
    const unknown = await requestParticipantOtp(email("nobody"), { ip: ip() });
    expect(known).toEqual(unknown);
    expect(await db.participantAccess.count({ where: { email: email("nobody") } })).toBe(0);
  });

  it("issues a session only for the correct code and limits guesses", async () => {
    const spy = vi.spyOn(console, "info").mockImplementation(() => undefined);
    try {
      await requestParticipantOtp(email("sara"), { ip: ip() });
      const logged = spy.mock.calls.map((c) => String(c[0])).join("\n");
      const code = /verification code is (\d{6})/.exec(logged)?.[1];
      expect(code).toBeDefined();

      const wrong = code === "000000" ? "111111" : "000000";
      await expectCode(verifyParticipantOtp(email("sara"), wrong, { ip: ip() }), "IDENTITY_NOT_VERIFIED");
      const { token: session } = await verifyParticipantOtp(email("sara"), code!, { ip: ip() });
      const participant = await getParticipantFromToken(session);
      expect(participant?.id).toBe(participantIds.sara);
      // The code cannot be reused.
      await expectCode(verifyParticipantOtp(email("sara"), code!, { ip: ip() }), "IDENTITY_NOT_VERIFIED");
      expect(await getParticipantFromToken("not-a-real-token-0000000000")).toBeNull();
    } finally {
      spy.mockRestore();
    }
  });

  it("locks a code after too many wrong guesses", async () => {
    const spy = vi.spyOn(console, "info").mockImplementation(() => undefined);
    try {
      await requestParticipantOtp(email("muhammad"), { ip: ip() });
      const code = /verification code is (\d{6})/.exec(spy.mock.calls.map((c) => String(c[0])).join("\n"))![1];
      const wrong = code === "123456" ? "654321" : "123456";
      for (let i = 0; i < 5; i++) await expectCode(verifyParticipantOtp(email("muhammad"), wrong, { ip: ip() }), "IDENTITY_NOT_VERIFIED");
      await expectCode(verifyParticipantOtp(email("muhammad"), code, { ip: ip() }), "IDENTITY_NOT_VERIFIED");
    } finally {
      spy.mockRestore();
    }
  });
});
