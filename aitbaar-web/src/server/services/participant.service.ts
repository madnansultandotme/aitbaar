import Papa from "papaparse";
import { z } from "zod";
import { db } from "@/lib/db/client";
import { AppError } from "@/lib/errors";
import { generateToken } from "@/lib/security/tokens";
import { validateParticipantCSV, validateParticipantCSVWithMapping, type CsvValidationResult, type ColumnMapping } from "@/lib/validation/csv";
import { assertEventAccess, type Actor } from "@/lib/auth/access";
import { writeAudit } from "./audit.service";
import { defaultTicketTypeId } from "@/server/repositories/ticket.repository";
import { answerText, readStoredAnswers } from "@/lib/registration/answers";
import type { Prisma, RegistrationStatus } from "@/generated/prisma/client";

export { validateParticipantCSV };

export interface ImportSummary {
  total: number;
  valid: number;
  invalid: number;
  duplicates: number;
  imported: number;
}

/** Preview: validates the file and reports clashes with existing registrations. Writes nothing. */
export async function previewParticipantImport(
  actor: Actor, 
  eventId: string, 
  csvText: string, 
  mapping?: ColumnMapping,
  uiSelectedDays?: number[] | null
) {
  await assertEventAccess(actor, eventId);
  
  // Get event days for validation
  const event = await db.event.findUnique({
    where: { id: eventId },
    include: { days: { orderBy: { dayNumber: 'asc' } } }
  });
  if (!event) throw new AppError("NOT_FOUND", "Event not found.");
  
  const totalDays = event.days.length;
  const result = mapping 
    ? validateParticipantCSVWithMapping(csvText, mapping, totalDays) 
    : validateParticipantCSV(csvText, totalDays);
    
  if (result.fatalError) throw new AppError("INVALID_INPUT", result.fatalError);
  
  // Apply UI-selected days to rows that don't have CSV days
  const rows = result.rows.map(row => {
    if (row.status === 'valid' && row.data) {
      // Priority: CSV days > UI selection > all days (null)
      if (row.data.dayNumbers === undefined && uiSelectedDays !== undefined) {
        row.data.dayNumbers = uiSelectedDays;
      }
    }
    return row;
  });
  
  const existing = await findExistingRegistrations(eventId, result);
  const finalRows = rows.map((r) => {
    if (r.status !== "valid" || !r.data) return r;
    
    const email = r.data.email;
    const existingStatus = existing.emails.get(email);
    const existingDays = existing.existingDays.get(email) || [];
    
    // Get the days this row is trying to register for
    // Priority: CSV days > UI selection > all event days
    const newDays = r.data.dayNumbers !== undefined && r.data.dayNumbers !== null 
      ? r.data.dayNumbers 
      : event.days.map(d => d.dayNumber);
    
    // Check if trying to register for days they're already registered for
    const duplicateDays = newDays.filter(day => existingDays.includes(day));
    
    if (existingStatus && duplicateDays.length > 0 && duplicateDays.length === newDays.length) {
      // All requested days are already registered - full duplicate
      return { ...r, status: "duplicate" as const, errors: [`Already registered for Day ${duplicateDays.join(', ')}`] };
    } else if (existingStatus && duplicateDays.length > 0) {
      // Some days are duplicates - partial duplicate (we'll handle this in import by merging)
      return { 
        ...r, 
        status: "valid" as const, 
        warnings: [`Already registered for Day ${duplicateDays.join(', ')}. Will add remaining days.`] 
      };
    } else if (r.data.registrationId && existing.regIds.has(r.data.registrationId.toLowerCase())) {
      return { ...r, status: "duplicate" as const, errors: ["Registration ID already used in this event"] };
    }
    
    return r;
  });
  
  return {
    rows: finalRows,
    summary: {
      total: result.summary.total,
      valid: finalRows.filter((r) => r.status === "valid").length,
      invalid: result.summary.invalid,
      duplicates: finalRows.filter((r) => r.status === "duplicate").length,
    },
  };
}

async function findExistingRegistrations(eventId: string, result: CsvValidationResult) {
  const emails = result.rows.filter((r) => r.data).map((r) => r.data!.email);
  const regs = await db.registration.findMany({
    where: { eventId },
    select: { 
      registrationId: true, 
      status: true, 
      participant: { select: { email: true } },
      registeredDays: { select: { dayId: true, day: { select: { dayNumber: true } } } }
    },
  });
  const emailSet = new Set(emails);
  return {
    emails: new Map(regs.filter((r) => emailSet.has(r.participant.email)).map((r) => [
      r.participant.email, 
      r.status
    ])),
    regIds: new Set(regs.map((r) => r.registrationId.toLowerCase())),
    // Track existing day registrations per email
    existingDays: new Map(regs.filter((r) => emailSet.has(r.participant.email)).map((r) => [
      r.participant.email,
      r.registeredDays.map(rd => rd.day.dayNumber)
    ]))
  };
}

/** Pending and waitlisted guests registered through the form; the organizer approves them instead of importing. */
function duplicateMessage(status: RegistrationStatus): string {
  if (status === "PENDING") return "Already registered as Pending: approve them on the Participants tab";
  if (status === "WAITLIST") return "Already registered on the Waitlist: approve them on the Participants tab";
  return "Already registered for this event";
}

/**
 * Commit an import. The file is re-validated server-side (never trust the preview), and only
 * valid, not-yet-registered rows are written, atomically.
 */
export async function importParticipants(
  actor: Actor, 
  eventId: string, 
  csvText: string, 
  mapping?: ColumnMapping,
  uiSelectedDays?: number[] | null
): Promise<ImportSummary> {
  await assertEventAccess(actor, eventId);
  
  // Get event days
  const event = await db.event.findUnique({
    where: { id: eventId },
    include: { days: { orderBy: { dayNumber: 'asc' } } }
  });
  if (!event) throw new AppError("NOT_FOUND", "Event not found.");
  
  const totalDays = event.days.length;
  const dayIdByNumber = new Map(event.days.map(d => [d.dayNumber, d.id]));
  
  const validation = mapping 
    ? validateParticipantCSVWithMapping(csvText, mapping, totalDays) 
    : validateParticipantCSV(csvText, totalDays);
    
  if (validation.fatalError) throw new AppError("INVALID_INPUT", validation.fatalError);

  const valid = validation.rows
    .filter((r) => r.status === "valid")
    .map((r) => {
      const data = r.data!;
      // Apply UI selection if no CSV days (null means "all days" from CSV, so only override undefined/null when UI selection exists)
      if ((data.dayNumbers === undefined || data.dayNumbers === null) && uiSelectedDays !== undefined) {
        data.dayNumbers = uiSelectedDays;
      }
      return data;
    });

  const imported = await db.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Event" WHERE "id" = ${eventId} FOR UPDATE`;
      const currentEvent = await tx.event.findUniqueOrThrow({ where: { id: eventId }, select: { status: true } });
      if (currentEvent.status === "COMPLETED" || currentEvent.status === "CANCELLED") {
        throw new AppError("INVALID_TRANSITION", "Registrations cannot be imported after an event is completed or cancelled.");
      }
      const emails = valid.map((r) => r.email);
      const found = await tx.participant.findMany({ where: { email: { in: emails } }, select: { email: true } });
      const known = new Set(found.map((p) => p.email));

      // The shared participant row is only an identity for the email. Details (name, phone, ...) are stored
      // on this event's registration below, so nothing from this import reaches another organizer and
      // nothing another organizer stored is shown here.
      await tx.participant.createMany({
        data: valid.filter((r) => !known.has(r.email)).map((r) => ({ name: r.name, email: r.email })),
        skipDuplicates: true,
      });

      const participants = await tx.participant.findMany({
        where: { email: { in: emails } },
        select: { id: true, email: true },
      });
      const idByEmail = new Map(participants.map((p) => [p.email, p.id]));

      // Fetch existing registrations with their day assignments
      const existing = await tx.registration.findMany({
        where: { eventId },
        select: { 
          id: true,
          participantId: true, 
          registrationId: true,
          registeredDays: { select: { dayId: true } }
        },
      });
      
      // Imported guests are the organizer's own list: they are GOING on the default ticket, ignoring capacity.
      const ticketTypeId = await defaultTicketTypeId(eventId, tx);
      const registeredIds = new Set(existing.map((r) => r.participantId));
      const usedRegIds = new Set(existing.map((r) => r.registrationId.toLowerCase()));
      const existingByParticipantId = new Map(existing.map(r => [r.participantId, r]));

      const toCreate: Array<{ regData: Prisma.RegistrationCreateManyInput; dayNumbers: number[] }> = [];
      const toUpdate: Array<{ registrationId: string; newDays: string[] }> = [];
      
      for (const row of valid) {
        const participantId = idByEmail.get(row.email);
        if (!participantId) continue;
        
        const dayNumbers = (row.dayNumbers !== null && row.dayNumbers !== undefined) 
          ? row.dayNumbers 
          : event.days.map(d => d.dayNumber);
        const newDayIds = dayNumbers.map(dayNum => dayIdByNumber.get(dayNum)!);
        
        // Check if participant already has a registration
        const existingReg = existingByParticipantId.get(participantId);
        
        if (existingReg) {
          // Participant exists - add new days they're not already registered for
          const existingDayIds = new Set(existingReg.registeredDays.map(rd => rd.dayId));
          const daysToAdd = newDayIds.filter(dayId => !existingDayIds.has(dayId));
          
          if (daysToAdd.length > 0) {
            toUpdate.push({ registrationId: existingReg.id, newDays: daysToAdd });
          }
        } else {
          // New participant - create registration
          let registrationId = row.registrationId;
          if (registrationId && usedRegIds.has(registrationId.toLowerCase())) continue;
          registrationId ??= `REG-${generateToken(8).toUpperCase()}`;
          usedRegIds.add(registrationId.toLowerCase());
          registeredIds.add(participantId);
          
          toCreate.push({
            regData: {
              eventId,
              participantId,
              registrationId,
              ticketTypeId,
              status: "GOING",
              source: "IMPORT",
              name: row.name,
              phone: row.phone ?? null,
              organization: row.organization ?? null,
              role: row.role ?? null,
            },
            dayNumbers
          });
        }
      }

      // Create new registrations and their day assignments
      const createdRegistrations: string[] = [];
      for (const item of toCreate) {
        const registration = await tx.registration.create({ data: item.regData });
        createdRegistrations.push(registration.id);
        
        // Create RegistrationDay records
        await tx.registrationDay.createMany({
          data: item.dayNumbers.map(dayNum => ({
            registrationId: registration.id,
            dayId: dayIdByNumber.get(dayNum)!,
          })),
        });
      }
      
      // Add new days to existing registrations
      let updatedCount = 0;
      for (const update of toUpdate) {
        await tx.registrationDay.createMany({
          data: update.newDays.map(dayId => ({
            registrationId: update.registrationId,
            dayId,
          })),
          skipDuplicates: true,
        });
        updatedCount++;
      }

      const importedCount = createdRegistrations.length;
      await writeAudit(
        {
          userId: actor.id,
          action: "CSV_IMPORTED",
          entityType: "Event",
          entityId: eventId,
          metadata: { 
            ...validation.summary, 
            imported: importedCount,
            updated: updatedCount,
            totalProcessed: importedCount + updatedCount
          },
        },
        tx,
      );
      return { imported: importedCount, updated: updatedCount };
    },
    { timeout: 60_000, maxWait: 10_000 },
  );

  const s = validation.summary;
  return {
    total: s.total,
    valid: s.valid,
    invalid: s.invalid,
    duplicates: s.duplicates,
    imported: imported.imported + imported.updated,
  };
}

const optionalDetail = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use at most ${max} characters.`)
    .optional()
    .transform((v) => (v ? v : null));

const guestDetailsSchema = z.object({
  name: z.string().trim().min(1, "Enter the guest's name.").max(200, "Names can be at most 200 characters."),
  phone: optionalDetail(50),
  organization: optionalDetail(200),
  role: optionalDetail(100),
});

/**
 * The organizer corrects a guest's details for their own event. Only this registration changes: other
 * organizers' records of the same email and certificates already issued (which keep their printed name)
 * are untouched.
 */
export async function updateGuestDetails(actor: Actor, eventId: string, registrationDbId: string, raw: unknown) {
  await assertEventAccess(actor, eventId);
  const parsed = guestDetailsSchema.safeParse(raw);
  if (!parsed.success) throw new AppError("INVALID_INPUT", parsed.error.issues[0]?.message ?? "Check the details.");
  const reg = await db.registration.findUnique({ where: { id: registrationDbId }, select: { id: true, eventId: true, name: true } });
  if (!reg || reg.eventId !== eventId) throw new AppError("NOT_FOUND", "Registration not found.");
  await db.$transaction(async (tx) => {
    await tx.registration.update({ where: { id: reg.id }, data: parsed.data });
    await writeAudit(
      {
        userId: actor.id,
        action: "REGISTRATION_GUEST_UPDATED",
        entityType: "Registration",
        entityId: reg.id,
        metadata: { eventId, nameChanged: reg.name !== parsed.data.name },
      },
      tx,
    );
  });
}

/** Luma-style guest list tabs. "checked_in" and "not_checked_in" are about GOING guests. */
export const GUEST_TABS = ["going", "pending", "waitlist", "not_going", "checked_in", "not_checked_in", "all"] as const;
export type GuestTab = (typeof GUEST_TABS)[number];
export const GUEST_SORTS = ["registered", "name", "email", "checkin"] as const;
export type GuestSort = (typeof GUEST_SORTS)[number];
export type AttendanceFilter = "all" | "present" | "absent" | "complete" | "partial";

export interface GuestListOptions {
  q?: string;
  tab?: GuestTab;
  /** Attendance filter on top of the tab ("present" = at least one day, "complete" = every day). */
  filter?: AttendanceFilter;
  ticketTypeId?: string;
  sort?: GuestSort;
}

const TAB_STATUS: Partial<Record<GuestTab, RegistrationStatus>> = {
  going: "GOING",
  pending: "PENDING",
  waitlist: "WAITLIST",
  not_going: "NOT_GOING",
  checked_in: "GOING",
  not_checked_in: "GOING",
};

/** Who attended how many days, and when they last checked in. */
async function attendanceByParticipant(eventId: string) {
  const rows = await db.attendance.groupBy({
    by: ["participantId"],
    where: { eventId, status: "PRESENT" },
    _count: { _all: true },
    _max: { checkedInAt: true },
  });
  return new Map(rows.map((r) => [r.participantId, { days: r._count._all, lastCheckIn: r._max.checkedInAt }]));
}

function guestWhere(eventId: string, opts: GuestListOptions, attended: Map<string, { days: number }>, totalDays: number) {
  const and: Prisma.RegistrationWhereInput[] = [];
  const tab = opts.tab ?? "going";
  const status = TAB_STATUS[tab];
  if (status) and.push({ status });
  const attendedIds = [...attended.keys()];
  if (tab === "checked_in") and.push({ participantId: { in: attendedIds } });
  if (tab === "not_checked_in") and.push({ participantId: { notIn: attendedIds } });
  if (opts.filter && opts.filter !== "all") {
    const complete = [...attended].filter(([, a]) => a.days >= totalDays).map(([id]) => id);
    and.push({
      participantId:
        opts.filter === "present"
          ? { in: attendedIds }
          : opts.filter === "absent"
            ? { notIn: attendedIds }
            : opts.filter === "complete"
              ? { in: complete }
              : { in: attendedIds.filter((id) => !complete.includes(id)) },
    });
  }
  if (opts.ticketTypeId) and.push({ ticketTypeId: opts.ticketTypeId });
  const q = opts.q?.trim();
  if (q) {
    // Email "contains" also covers searching by email domain ("acme.com").
    and.push({
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { participant: { email: { contains: q.toLowerCase() } } },
        { organization: { contains: q, mode: "insensitive" } },
        { registrationId: { contains: q, mode: "insensitive" } },
      ],
    });
  }
  return { eventId, AND: and } satisfies Prisma.RegistrationWhereInput;
}

/** Database order for each sort. "checkin" is ordered in memory (see orderedGuestIds); this is only its tie-break. */
const GUEST_ORDER: Record<GuestSort, Prisma.RegistrationOrderByWithRelationInput[]> = {
  registered: [{ createdAt: "desc" }, { id: "asc" }],
  name: [{ name: "asc" }, { id: "asc" }],
  email: [{ participant: { email: "asc" } }, { id: "asc" }],
  checkin: [{ createdAt: "desc" }, { id: "asc" }],
};

/** Registration ids matching the options, in display order. Check-in sort is done in memory (latest first). */
async function orderedGuestIds(where: Prisma.RegistrationWhereInput, sort: GuestSort, attended: Map<string, { lastCheckIn: Date | null }>) {
  if (sort !== "checkin") return null;
  const rows = await db.registration.findMany({ where, select: { id: true, participantId: true, createdAt: true } });
  const t = (pid: string) => attended.get(pid)?.lastCheckIn?.getTime() ?? -1;
  return rows.sort((a, b) => t(b.participantId) - t(a.participantId) || b.createdAt.getTime() - a.createdAt.getTime()).map((r) => r.id);
}

/** Count of guests in each tab (not affected by search or the ticket filter, as in Luma). */
export async function guestTabCounts(eventId: string, attendedIds?: string[]): Promise<Record<Exclude<GuestTab, "all">, number>> {
  const ids = attendedIds ?? [...(await attendanceByParticipant(eventId)).keys()];
  const [byStatus, checkedIn] = await Promise.all([
    db.registration.groupBy({ by: ["status"], where: { eventId }, _count: { _all: true } }),
    db.registration.count({ where: { eventId, status: "GOING", participantId: { in: ids } } }),
  ]);
  const c = (s: RegistrationStatus) => byStatus.find((b) => b.status === s)?._count._all ?? 0;
  return {
    going: c("GOING"),
    pending: c("PENDING"),
    waitlist: c("WAITLIST"),
    not_going: c("NOT_GOING"),
    checked_in: checkedIn,
    not_checked_in: c("GOING") - checkedIn,
  };
}

export async function listParticipants(actor: Actor, eventId: string, opts: GuestListOptions & { page?: number; pageSize?: number } = {}) {
  await assertEventAccess(actor, eventId);
  const pageSize = opts.pageSize ?? 25;
  const page = Math.max(1, opts.page ?? 1);
  const sort = opts.sort ?? "registered";
  const [totalDays, attended, ticketCount] = await Promise.all([
    db.eventDay.count({ where: { eventId } }),
    attendanceByParticipant(eventId),
    db.ticketType.count({ where: { eventId } }),
  ]);
  const where = guestWhere(eventId, opts, attended, totalDays);
  const ordered = await orderedGuestIds(where, sort, attended);

  // Only the email comes from the shared participant row; every other detail is this event's own.
  const include = { participant: { select: { email: true } }, ticketType: { select: { id: true, name: true } } } as const;
  const [total, regs, counts] = await Promise.all([
    ordered ? Promise.resolve(ordered.length) : db.registration.count({ where }),
    ordered
      ? db.registration
          .findMany({ where: { id: { in: ordered.slice((page - 1) * pageSize, page * pageSize) } }, include })
          .then((rows) => rows.sort((a, b) => ordered.indexOf(a.id) - ordered.indexOf(b.id)))
      : db.registration.findMany({ where, orderBy: GUEST_ORDER[sort], skip: (page - 1) * pageSize, take: pageSize, include }),
    guestTabCounts(eventId, [...attended.keys()]),
  ]);
  const certs = await db.certificate.groupBy({
    by: ["participantId"],
    where: { eventId, participantId: { in: regs.map((r) => r.participantId) } },
    _count: { _all: true },
  });
  const items = regs.map((r) => {
    const a = attended.get(r.participantId);
    const daysAttended = a?.days ?? 0;
    return {
      ...r,
      answers: readStoredAnswers(r.answers),
      present: daysAttended > 0,
      daysAttended,
      totalDays,
      lastCheckIn: a?.lastCheckIn ?? null,
      certificates: certs.find((c) => c.participantId === r.participantId)?._count._all ?? 0,
    };
  });
  return { total, page, pageSize, items, totalDays, counts, multipleTickets: ticketCount > 1 };
}

/** Neutralise spreadsheet formula injection in exported cells. */
function safeCell(value: string | null | undefined): string {
  const v = value ?? "";
  return /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
}

/** Unique CSV headers for the current questions (a repeated label gets " (2)", " (3)", …). */
function questionHeaders(labels: string[], taken: Set<string>): string[] {
  const used = new Set(taken);
  return labels.map((label) => {
    const base = label.trim() || "Question";
    let header = base;
    for (let i = 2; used.has(header.toLowerCase()); i++) header = `${base} (${i})`;
    used.add(header.toLowerCase());
    return header;
  });
}

/**
 * The guest list as CSV: every guest (or the current filter), as in Luma. Attendance columns: a one-day
 * event keeps `attendance` and `checked_in_at`; a multi-day event has `day_N`, `day_N_checked_in_at`,
 * `days_attended` and `total_days`. Then one column per current question. Answers to deleted questions
 * stay on each guest but are not exported.
 */
export async function exportParticipantsCsv(actor: Actor, eventId: string, opts: GuestListOptions = {}): Promise<string> {
  await assertEventAccess(actor, eventId);
  const [days, attendances, questions, attended] = await Promise.all([
    db.eventDay.findMany({ where: { eventId }, orderBy: { dayNumber: "asc" }, select: { id: true, dayNumber: true } }),
    db.attendance.findMany({ where: { eventId, status: "PRESENT" } }),
    db.registrationQuestion.findMany({ where: { eventId }, orderBy: [{ position: "asc" }, { createdAt: "asc" }] }),
    attendanceByParticipant(eventId),
  ]);
  const options = { ...opts, tab: opts.tab ?? "all" };
  const sort = options.sort ?? "registered";
  const where = guestWhere(eventId, options, attended, days.length);
  const ordered = await orderedGuestIds(where, sort, attended);
  const include = { participant: { select: { email: true } }, ticketType: { select: { name: true } } } as const;
  const regs = ordered
    ? (await db.registration.findMany({ where: { id: { in: ordered } }, include })).sort((a, b) => ordered.indexOf(a.id) - ordered.indexOf(b.id))
    : await db.registration.findMany({ where, include, orderBy: GUEST_ORDER[sort] });
  const byKey = new Map(attendances.map((a) => [`${a.participantId}:${a.dayId}`, a]));

  const baseFields = [
    "registration_id",
    "name",
    "email",
    "phone",
    "organization",
    "role",
    "ticket_type",
    "status",
    "not_going_reason",
    "source",
    "registered_at",
    "checked_in",
  ];
  const attendanceFields =
    days.length === 1
      ? ["attendance", "checked_in_at"]
      : [...days.flatMap((d) => [`day_${d.dayNumber}`, `day_${d.dayNumber}_checked_in_at`]), "days_attended", "total_days"];
  const qHeaders = questionHeaders(
    questions.map((q) => q.label),
    new Set([...baseFields, ...attendanceFields]),
  );

  const data = regs.map((r) => {
    const records = days.map((d) => byKey.get(`${r.participantId}:${d.id}`));
    const answers = new Map(readStoredAnswers(r.answers).map((a) => [a.questionId, a]));
    const row: string[] = [
      safeCell(r.registrationId),
      safeCell(r.name),
      // Emails can legally start with "=" or "+", so they are neutralised like every other cell (F-14).
      safeCell(r.participant.email),
      safeCell(r.phone),
      safeCell(r.organization),
      safeCell(r.role),
      safeCell(r.ticketType.name),
      r.status,
      r.notGoingReason ?? "",
      r.source,
      r.createdAt.toISOString(),
      records.some(Boolean) ? "yes" : "no",
    ];
    if (days.length === 1) {
      const a = records[0];
      row.push(a ? a.status : "ABSENT", a ? a.checkedInAt.toISOString() : "");
    } else {
      for (const a of records) row.push(a ? a.status : "ABSENT", a ? a.checkedInAt.toISOString() : "");
      row.push(String(records.filter(Boolean).length), String(days.length));
    }
    for (const q of questions) {
      const a = answers.get(q.id);
      row.push(a ? safeCell(answerText(a.value)) : "");
    }
    return row;
  });

  // Headers are user text too (question labels), so they get the same formula neutralising.
  return Papa.unparse({ fields: [...baseFields, ...attendanceFields, ...qHeaders.map((h) => safeCell(h))], data });
}
