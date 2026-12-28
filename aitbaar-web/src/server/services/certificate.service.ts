import { db } from "@/lib/db/client";
import { AppError } from "@/lib/errors";
import { assertEventAccess, type Actor } from "@/lib/auth/access";
import { isOwnerInactive, OWNER_STATE_SELECT } from "@/lib/auth/account-state";
import { getStorage, StorageKeys } from "@/lib/storage";
import { verificationUrl } from "@/lib/qr";
import { CERTIFICATE_CHECK_LENGTH, formatCertificateId, isCertificateIdFormat } from "@/lib/certificates/id";
import { generateReadableCode } from "@/lib/security/tokens";
import { renderCertificatePdf } from "@/lib/certificates/renderer";
import { templateConfigSchema } from "@/lib/certificates/template-config";
import {
  attendanceSummaryText,
  completionOffered,
  completionProgress,
  type CompletionProgress,
} from "@/lib/certificates/completion";
import { dayLabelText, formatLongDate, scheduleRangeText } from "@/lib/events/schedule";
import { ACTIVE_STATUSES, canGuestCancel } from "@/lib/registration/state";
import { writeAudit } from "./audit.service";
import { Prisma, type CertificateType } from "@/generated/prisma/client";

/** A day certificate (one day's attendance) or the completion certificate (attending enough days). */
export type CertificateKind = "DAY" | "COMPLETION";

export type EligibilityReason =
  | "PARTICIPANT_NOT_FOUND"
  | "NOT_REGISTERED"
  | "DAY_REQUIRED"
  | "DAY_NOT_FOUND"
  | "NOT_ATTENDED"
  | "CERTIFICATES_DISABLED"
  | "NO_TEMPLATE"
  | "COMPLETION_NOT_OFFERED"
  | "NOT_ENOUGH_DAYS"
  | "COMPLETION_DISABLED"
  | "NO_COMPLETION_TEMPLATE"
  | "EVENT_NOT_COMPLETED"
  | "ORGANIZER_SUSPENDED";

interface DayInfo {
  id: string;
  dayNumber: number;
  label: string | null;
  date: Date;
}

export type Eligibility =
  | {
      eligible: true;
      participantId: string;
      eventId: string;
      kind: CertificateKind;
      templateId: string;
      /** The day, for a day certificate. */
      day: DayInfo | null;
      /** How many days they attended, for the completion certificate. */
      progress: CompletionProgress | null;
    }
  | { eligible: false; reason: EligibilityReason };

/**
 * The single source of truth for certificate eligibility. Always evaluated on the server.
 *
 * DAY: participant exists AND registered AND attended THAT day AND per-day certificates are on AND a template is set.
 * COMPLETION: participant exists AND registered AND the event has 2+ days AND they attended enough days
 *   AND the completion certificate is on AND a template is set AND, when the requirement is below "every day",
 *   the organizer has completed the event.
 *
 * For a one-day event the day is implied. For a multi-day event a day certificate must name its day.
 */
export async function checkCertificateEligibility(input: {
  participantId: string;
  eventId: string;
  kind?: CertificateKind;
  dayId?: string;
}): Promise<Eligibility> {
  const kind = input.kind ?? "DAY";
  const participant = await db.participant.findUnique({ where: { id: input.participantId }, select: { id: true } });
  if (!participant) return { eligible: false, reason: "PARTICIPANT_NOT_FOUND" };

  const registration = await db.registration.findUnique({
    where: { eventId_participantId: { eventId: input.eventId, participantId: input.participantId } },
    select: {
      status: true,
      event: {
        select: {
          status: true,
          createdBy: { select: OWNER_STATE_SELECT },
          certificateEnabled: true,
          certificateTemplateId: true,
          completionEnabled: true,
          completionTemplateId: true,
          completionMinDays: true,
          days: { orderBy: { dayNumber: "asc" }, select: { id: true, dayNumber: true, label: true, date: true } },
        },
      },
    },
  });
  // Only GOING guests are registered for certificate purposes.
  if (!registration || registration.status !== "GOING") return { eligible: false, reason: "NOT_REGISTERED" };
  const event = registration.event;
  // A suspended or deleted organizer's events issue no new certificates (issued ones keep verifying). F-15.
  if (isOwnerInactive(event.createdBy)) return { eligible: false, reason: "ORGANIZER_SUSPENDED" };

  if (kind === "DAY") {
    const day = input.dayId ? event.days.find((d) => d.id === input.dayId) : event.days.length === 1 ? event.days[0] : undefined;
    if (!input.dayId && !day) return { eligible: false, reason: "DAY_REQUIRED" };
    if (!day) return { eligible: false, reason: "DAY_NOT_FOUND" };

    const attendance = await db.attendance.findUnique({
      where: { dayId_participantId: { dayId: day.id, participantId: input.participantId } },
      select: { status: true },
    });
    if (!attendance || attendance.status !== "PRESENT") return { eligible: false, reason: "NOT_ATTENDED" };
    if (!event.certificateEnabled) return { eligible: false, reason: "CERTIFICATES_DISABLED" };
    
    // Check for day-specific template first, then fall back to event-level template
    const dayTemplate = await db.dayCertificateTemplate.findUnique({
      where: { dayId: day.id },
      select: { templateId: true },
    });
    const templateId = dayTemplate?.templateId ?? event.certificateTemplateId;
    
    if (!templateId) return { eligible: false, reason: "NO_TEMPLATE" };
    return {
      eligible: true,
      participantId: input.participantId,
      eventId: input.eventId,
      kind,
      templateId,
      day,
      progress: null,
    };
  }

  // Completion certificate.
  const totalDays = event.days.length;
  if (!completionOffered(totalDays)) return { eligible: false, reason: "COMPLETION_NOT_OFFERED" };
  const attended = await db.attendance.count({
    where: { eventId: input.eventId, participantId: input.participantId, status: "PRESENT" },
  });
  const progress = completionProgress({
    attended,
    totalDays,
    minDays: event.completionMinDays,
    eventCompleted: event.status === "COMPLETED",
  });
  if (!progress.requirementMet) return { eligible: false, reason: "NOT_ENOUGH_DAYS" };
  if (!event.completionEnabled) return { eligible: false, reason: "COMPLETION_DISABLED" };
  if (!event.completionTemplateId) return { eligible: false, reason: "NO_COMPLETION_TEMPLATE" };
  if (!progress.available) return { eligible: false, reason: "EVENT_NOT_COMPLETED" };
  return {
    eligible: true,
    participantId: input.participantId,
    eventId: input.eventId,
    kind,
    templateId: event.completionTemplateId,
    day: null,
    progress,
  };
}

// ───────── What a participant sees in the portal ─────────

export type DayCertificateState =
  | "UPCOMING" // the day has not happened yet
  | "CHECKIN_OPEN" // check-in is open and they have not checked in
  | "ABSENT" // attendance was not recorded
  | "AVAILABLE" // attended, certificate can be generated
  | "GENERATED"
  | "REVOKED"
  | "NOT_AVAILABLE"; // attended, but the organizer has not turned day certificates on

export type CompletionCertificateState =
  | "IN_PROGRESS" // has not attended enough days yet
  | "WAITING_FOR_EVENT" // attended enough, waiting for the organizer to complete the event
  | "AVAILABLE"
  | "GENERATED"
  | "REVOKED";

export interface PortalDay {
  dayId: string;
  dayNumber: number;
  label: string | null;
  date: Date;
  state: DayCertificateState;
  certificateId: string | null;
}

export interface PortalCompletion {
  state: CompletionCertificateState;
  attended: number;
  required: number;
  total: number;
  missing: number;
  certificateId: string | null;
}

const dayStartUtc = (d: Date) => Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());

/** Events a participant is registered for, with the state of each day's certificate and the completion certificate. */
export async function getEligibleEvents(participantId: string, now: Date = new Date()) {
  // Pending/waitlisted registrations remain visible. A not-going registration is included only when attendance
  // history exists, so a participant can still see any certificate already issued for that event.
  const registrations = await db.registration.findMany({
    where: {
      participantId,
      OR: [
        { status: { in: ACTIVE_STATUSES } },
        { event: { attendances: { some: { participantId } } } },
      ],
    },
    include: {
      ticketType: { select: { name: true } },
      event: {
        select: {
          id: true,
          name: true,
          status: true,
          allowGuestCancel: true,
          createdBy: { select: OWNER_STATE_SELECT },
          _count: { select: { ticketTypes: true } },
          certificateEnabled: true,
          certificateTemplateId: true,
          completionEnabled: true,
          completionTemplateId: true,
          completionMinDays: true,
          days: { orderBy: { dayNumber: "asc" }, select: { id: true, dayNumber: true, label: true, date: true, attendanceStatus: true } },
        },
      },
    },
  });
  const eventIds = registrations.map((r) => r.eventId);
  const dayIds = registrations.flatMap((r) => r.event.days.map((d) => d.id));
  const [attendances, certificates, dayCertificateTemplates] = await Promise.all([
    db.attendance.findMany({ where: { participantId, eventId: { in: eventIds }, status: "PRESENT" }, select: { dayId: true } }),
    db.certificate.findMany({
      where: { participantId, eventId: { in: eventIds } },
      select: { eventId: true, dayId: true, certificateId: true, status: true, certificateType: true },
    }),
    db.dayCertificateTemplate.findMany({
      where: { dayId: { in: dayIds } },
      select: { dayId: true, templateId: true },
    }),
  ]);
  const attendedDays = new Set(attendances.map((a) => a.dayId));
  const dayTemplateMap = new Map(dayCertificateTemplates.map((dct) => [dct.dayId, dct.templateId]));
  const today = dayStartUtc(now);

  const events = registrations.map((r) => {
    const e = r.event;
    const ownerSuspended = isOwnerInactive(e.createdBy);
    const days: PortalDay[] = e.days.map((d) => {
      const cert = certificates.find((c) => c.certificateType === "PARTICIPATION" && c.dayId === d.id);
      const attended = attendedDays.has(d.id);
      const dayTemplate = dayTemplateMap.get(d.id);
      const hasTemplate = e.certificateTemplateId || dayTemplate;
      let state: DayCertificateState;
      if (cert) state = cert.status === "REVOKED" ? "REVOKED" : "GENERATED";
      else if (attended) state = r.status === "GOING" && e.certificateEnabled && hasTemplate && !ownerSuspended ? "AVAILABLE" : "NOT_AVAILABLE";
      else if (r.status === "NOT_GOING") state = "ABSENT";
      else if (d.attendanceStatus === "OPEN") state = "CHECKIN_OPEN";
      else if (dayStartUtc(d.date) > today) state = "UPCOMING";
      else state = "ABSENT";
      return { dayId: d.id, dayNumber: d.dayNumber, label: d.label, date: d.date, state, certificateId: cert?.certificateId ?? null };
    });

    const attendedCount = e.days.filter((d) => attendedDays.has(d.id)).length;
    const completionCert = certificates.find((c) => c.eventId === e.id && c.certificateType === "COMPLETION");
    const offered = completionOffered(e.days.length) && e.completionEnabled && Boolean(e.completionTemplateId) && !ownerSuspended;
    let completion: PortalCompletion | null = null;
    if (offered || completionCert) {
      const progress = completionProgress({
        attended: attendedCount,
        totalDays: e.days.length,
        minDays: e.completionMinDays,
        eventCompleted: e.status === "COMPLETED",
      });
      const state: CompletionCertificateState = completionCert
        ? completionCert.status === "REVOKED"
          ? "REVOKED"
          : "GENERATED"
        : progress.available
          ? "AVAILABLE"
          : progress.waitingForEventCompletion
            ? "WAITING_FOR_EVENT"
            : "IN_PROGRESS";
      completion = {
        state,
        attended: progress.attended,
        required: progress.required,
        total: progress.total,
        missing: progress.missing,
        certificateId: completionCert?.certificateId ?? null,
      };
    }

    const first = e.days[0]?.date ?? new Date(0);
    const last = e.days[e.days.length - 1]?.date ?? first;
    const checkedIn = attendedCount > 0;
    return {
      eventId: e.id,
      eventName: e.name,
      startDate: first,
      endDate: last,
      totalDays: e.days.length,
      multiDay: e.days.length > 1,
      registrationStatus: r.status,
      registrationId: r.registrationId,
      // A ticket name means something only when the event has more than one ticket type.
      ticketName: e._count.ticketTypes > 1 ? r.ticketType.name : null,
      canCancel: canGuestCancel({ allowGuestCancel: e.allowGuestCancel, status: r.status, checkedIn }),
      // Certificates are only for GOING guests.
      days: r.status === "GOING" || (r.status === "NOT_GOING" && checkedIn) ? days : [],
      completion: r.status === "GOING" ? completion : completion?.certificateId ? completion : null,
    };
  });

  return events.sort((a, b) => b.startDate.getTime() - a.startDate.getTime());
}

async function nextCertificateId(code: string, year: number): Promise<string> {
  const counter = await db.counter.upsert({
    where: { key: `cert:${code}:${year}` },
    create: { key: `cert:${code}:${year}`, value: 1 },
    update: { value: { increment: 1 } },
  });
  // The random check part makes IDs impossible to enumerate by counting (F-04).
  return formatCertificateId(code, year, counter.value, generateReadableCode(CERTIFICATE_CHECK_LENGTH));
}

/**
 * Participant-initiated, idempotent certificate generation.
 * Duplicates are prevented by UNIQUE(eventId, participantId, certificateType, scope), where the scope is the
 * day for a day certificate and "EVENT" for the completion certificate. If two requests race, the loser
 * discards its file and returns the winner's certificate.
 */
export async function generateCertificate(input: {
  participantId: string;
  eventId: string;
  kind?: CertificateKind;
  dayId?: string;
}) {
  const kind = input.kind ?? "DAY";
  const eligibility = await checkCertificateEligibility({ ...input, kind });
  if (!eligibility.eligible) {
    throw new AppError("NOT_ELIGIBLE", "You are not eligible for this certificate.");
  }

  const certificateType: CertificateType = kind === "DAY" ? "PARTICIPATION" : "COMPLETION";
  const scope = eligibility.day?.id ?? "EVENT";
  const uniqueWhere = {
    eventId_participantId_certificateType_scope: {
      eventId: input.eventId,
      participantId: input.participantId,
      certificateType,
      scope,
    },
  };

  const existing = await db.certificate.findUnique({ where: uniqueWhere });
  if (existing) return { certificate: existing, created: false };

  const [event, registration, template] = await Promise.all([
    db.event.findUniqueOrThrow({ where: { id: input.eventId }, include: { days: { orderBy: { dayNumber: "asc" } } } }),
    // The name and organization this organizer has for the guest (never another organizer's record).
    db.registration.findUniqueOrThrow({
      where: { eventId_participantId: { eventId: input.eventId, participantId: input.participantId } },
      select: { name: true, organization: true },
    }),
    db.certificateTemplate.findUniqueOrThrow({ where: { id: eligibility.templateId } }),
  ]);
  const participant = { id: input.participantId, name: registration.name, organization: registration.organization };
  const config = templateConfigSchema.parse(template.configuration);
  const storage = getStorage();

  const background = await storage.get(template.imageKey);
  if (!background) throw new Error(`Template image missing from storage: ${template.imageKey}`);

  const certificateId = await nextCertificateId(event.certificateCode, new Date().getUTCFullYear());
  const totalDays = event.days.length;
  const day = eligibility.day;
  const first = event.days[0]?.date ?? event.date;
  const last = event.days[totalDays - 1]?.date ?? event.date;

  const pdf = await renderCertificatePdf({
    background: { bytes: background.body, mimeType: background.contentType },
    width: template.width,
    height: template.height,
    config,
    verificationUrl: verificationUrl(certificateId),
    values: {
      participantName: participant.name,
      eventName: event.name,
      // A day certificate shows its own date; a completion certificate shows the whole run.
      eventDate: day ? formatLongDate(day.date) : scheduleRangeText(first, last),
      certificateId,
      organization: participant.organization ?? undefined,
      dayLabel: day ? dayLabelText(day, totalDays) : undefined,
      attendanceSummary: eligibility.progress ? attendanceSummaryText(eligibility.progress.attended, totalDays) : undefined,
    },
  });

  const fileKey = StorageKeys.certificate(event.id, certificateId);
  await storage.upload(fileKey, pdf, "application/pdf");

  try {
    const certificate = await db.$transaction(async (tx) => {
      const created = await tx.certificate.create({
        data: {
          certificateId,
          eventId: event.id,
          participantId: participant.id,
          templateId: template.id,
          certificateType,
          dayId: day?.id ?? null,
          scope,
          // Frozen: later edits to the guest's details never change an issued certificate.
          participantName: participant.name,
          participantOrganization: participant.organization,
          // What the completion certificate attests to, frozen at issue time.
          daysAttended: eligibility.progress?.attended ?? null,
          totalDays: eligibility.progress ? totalDays : null,
          fileKey,
          fileUrl: `/api/certificates/${certificateId}/file`,
        },
      });
      await writeAudit(
        {
          userId: null,
          action: "CERTIFICATE_GENERATED",
          entityType: "Certificate",
          entityId: created.id,
          metadata: {
            certificateId,
            eventId: event.id,
            participantId: participant.id,
            kind,
            dayNumber: day?.dayNumber ?? null,
            selfService: true,
          },
        },
        tx,
      );
      return created;
    });
    return { certificate, created: true };
  } catch (e) {
    await storage.delete(fileKey).catch(() => undefined);
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      const winner = await db.certificate.findUnique({ where: uniqueWhere });
      if (winner) return { certificate: winner, created: false };
    }
    throw e;
  }
}

export async function getCertificate(certificateId: string) {
  if (!isCertificateIdFormat(certificateId)) return null;
  return db.certificate.findUnique({
    where: { certificateId },
    include: { event: { select: { id: true, name: true, createdById: true } } },
  });
}

export async function getCertificateFile(certificateId: string) {
  const cert = await getCertificate(certificateId);
  if (!cert) throw new AppError("CERTIFICATE_NOT_FOUND", "Certificate not found.");
  if (cert.status === "REVOKED") throw new AppError("CERTIFICATE_REVOKED", "This certificate has been revoked.");
  const file = await getStorage().get(cert.fileKey);
  if (!file) throw new AppError("CERTIFICATE_NOT_FOUND", "Certificate not found.");
  return { cert, body: file.body };
}

/** Revokes one certificate. Every other certificate the person holds for the event is unaffected. */
export async function revokeCertificate(actor: Actor, certificateId: string, reason?: string) {
  const cert = await db.certificate.findUnique({ where: { certificateId } });
  if (!cert) throw new AppError("CERTIFICATE_NOT_FOUND", "Certificate not found.");
  await assertEventAccess(actor, cert.eventId);
  if (cert.status === "REVOKED") return cert;
  return db.$transaction(async (tx) => {
    const updated = await tx.certificate.update({
      where: { id: cert.id },
      data: { status: "REVOKED", revokedAt: new Date() },
    });
    await writeAudit(
      {
        userId: actor.id,
        action: "CERTIFICATE_REVOKED",
        entityType: "Certificate",
        entityId: cert.id,
        metadata: { certificateId, reason: reason?.slice(0, 500) ?? null },
      },
      tx,
    );
    return updated;
  });
}

export interface PublicVerification {
  certificateId: string;
  status: "VALID" | "REVOKED";
  participantName: string;
  eventName: string;
  certificateType: CertificateType;
  kind: CertificateKind;
  /** Day certificates: which day, and how many days the event has. Null for completion certificates. */
  dayNumber: number | null;
  dayLabel: string | null;
  dayDate: Date | null;
  /** Completion certificates: the days attended and the days in the event, as recorded when it was issued. */
  daysAttended: number | null;
  totalDays: number | null;
  issuedAt: Date;
  /** Who issued it: the organizer's public name and page. Aitbaar confirms the record, not the issuer's claims. */
  issuer: { name: string; slug: string | null; suspended: boolean };
}

/** Public verification. Returns ONLY non-private fields (never email, phone, or internal ids). */
export async function verifyCertificate(certificateId: string): Promise<PublicVerification | null> {
  const id = certificateId.trim().toUpperCase();
  if (!isCertificateIdFormat(id)) return null;
  const cert = await db.certificate.findUnique({
    where: { certificateId: id },
    select: {
      certificateId: true,
      status: true,
      certificateType: true,
      issuedAt: true,
      daysAttended: true,
      totalDays: true,
      day: { select: { dayNumber: true, label: true, date: true } },
      participantName: true,
      event: {
        select: {
          name: true,
          _count: { select: { days: true } },
          createdBy: { select: { name: true, ...OWNER_STATE_SELECT, organizerProfile: { select: { displayName: true, slug: true } } } },
        },
      },
    },
  });
  if (!cert) return null;
  const kind: CertificateKind = cert.certificateType === "COMPLETION" ? "COMPLETION" : "DAY";
  const owner = cert.event.createdBy;
  return {
    certificateId: cert.certificateId,
    status: cert.status === "REVOKED" ? "REVOKED" : "VALID",
    participantName: cert.participantName,
    issuer: {
      name: owner.organizerProfile?.displayName ?? owner.name,
      // A suspended or deleted organizer's public page is offline, so do not link to it.
      slug: isOwnerInactive(owner) ? null : (owner.organizerProfile?.slug ?? null),
      suspended: Boolean(owner.suspendedAt),
    },
    eventName: cert.event.name,
    certificateType: cert.certificateType,
    kind,
    dayNumber: cert.day?.dayNumber ?? null,
    dayLabel: cert.day?.label ?? null,
    dayDate: cert.day?.date ?? null,
    daysAttended: cert.daysAttended,
    totalDays: kind === "COMPLETION" ? cert.totalDays : cert.event._count.days,
    issuedAt: cert.issuedAt,
  };
}

export async function listCertificates(
  actor: Actor,
  opts: { page?: number; pageSize?: number; q?: string; eventId?: string } = {},
) {
  const pageSize = opts.pageSize ?? 25;
  const page = Math.max(1, opts.page ?? 1);
  const q = opts.q?.trim();
  const where: Prisma.CertificateWhereInput = {
    ...(actor.role === "ADMIN" ? {} : { event: { createdById: actor.id } }),
    ...(opts.eventId ? { eventId: opts.eventId } : {}),
    ...(q
      ? {
          OR: [
            { certificateId: { contains: q.toUpperCase() } },
            { participantName: { contains: q, mode: "insensitive" } },
            { participant: { email: { contains: q.toLowerCase() } } },
          ],
        }
      : {}),
  };
  const [total, items] = await Promise.all([
    db.certificate.count({ where }),
    db.certificate.findMany({
      where,
      orderBy: { issuedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        event: { select: { name: true, createdBy: { select: { name: true } }, _count: { select: { days: true } } } },
        day: { select: { dayNumber: true, label: true } },
        participant: { select: { email: true } },
      },
    }),
  ]);
  return { total, page, pageSize, items };
}
