"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireHost } from "@/lib/auth/authorization";
import { AppError } from "@/lib/errors";
import { db } from "@/lib/db/client";
import { formAction, str, type FormState } from "@/features/form-state";
import {
  createEvent,
  transitionEvent,
  updateCertificateSettings,
  updateEvent,
} from "@/server/services/event.service";
import {
  closeAttendance,
  openAttendance,
  setAttendanceManually,
  setCheckInLiveCode,
  setCheckInMode,
} from "@/server/services/attendance.service";
import { previewParticipantImport, importParticipants } from "@/server/services/participant.service";
import { parseCsvHeaders, type ColumnMapping } from "@/lib/validation/csv";
import { revokeCertificate } from "@/server/services/certificate.service";
import type { EventStatus } from "@/generated/prisma/client";

/** The schedule arrives as JSON from the schedule editor and is validated again by the service. */
function parseDays(fd: FormData): unknown[] | undefined {
  const raw = str(fd, "days");
  if (!raw) return undefined;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
  } catch {
    // fall through
  }
  throw new AppError("INVALID_INPUT", "The schedule could not be read. Please check the dates and try again.");
}

function eventFields(fd: FormData) {
  return {
    name: str(fd, "name"),
    description: str(fd, "description"),
    location: str(fd, "location"),
    certificateCode: str(fd, "certificateCode") || undefined,
    checkInMode: str(fd, "checkInMode") || undefined,
    days: parseDays(fd),
    // One-date shorthand, used only when no schedule was sent.
    date: str(fd, "date") || undefined,
    startTime: str(fd, "startTime") || undefined,
    endTime: str(fd, "endTime") || undefined,
  };
}

export async function createEventAction(_prev: FormState | null, fd: FormData): Promise<FormState> {
  return formAction(async () => {
    const actor = await requireHost();
    const event = await createEvent(actor, eventFields(fd));
    redirect(`/organizer/events/${event.id}`);
  });
}

export async function updateEventAction(eventId: string, _prev: FormState | null, fd: FormData): Promise<FormState> {
  return formAction(async () => {
    const actor = await requireHost();
    await updateEvent(actor, eventId, eventFields(fd));
    revalidatePath(`/organizer/events/${eventId}`, "layout");
    return { ok: true, message: "Event updated." };
  });
}

export async function transitionEventAction(eventId: string, to: EventStatus): Promise<FormState> {
  return formAction(async () => {
    await transitionEvent(await requireHost(), eventId, to);
    revalidatePath(`/organizer/events/${eventId}`, "layout");
  });
}

/** Open check-in for one day. A one-day event needs no day. */
export async function openAttendanceAction(eventId: string, dayId?: string): Promise<FormState> {
  return formAction(async () => {
    await openAttendance(await requireHost(), eventId, dayId);
    revalidatePath(`/organizer/events/${eventId}`, "layout");
  });
}

/** Close one day, or every open day when none is given. */
export async function closeAttendanceAction(eventId: string, dayId?: string): Promise<FormState> {
  return formAction(async () => {
    await closeAttendance(await requireHost(), eventId, dayId);
    revalidatePath(`/organizer/events/${eventId}`, "layout");
  });
}

export async function setCheckInModeAction(eventId: string, mode: "EVENT_LINK" | "DAY_LINKS"): Promise<FormState> {
  return formAction(async () => {
    if (mode !== "EVENT_LINK" && mode !== "DAY_LINKS") throw new AppError("INVALID_INPUT", "Choose how people check in.");
    await setCheckInMode(await requireHost(), eventId, mode);
    revalidatePath(`/organizer/events/${eventId}`, "layout");
    return { ok: true, message: mode === "DAY_LINKS" ? "Each day now has its own check-in link." : "One check-in link now covers the whole event." };
  });
}

export async function setCheckInLiveCodeAction(eventId: string, on: boolean): Promise<FormState> {
  return formAction(async () => {
    await setCheckInLiveCode(await requireHost(), eventId, on === true);
    revalidatePath(`/organizer/events/${eventId}`, "layout");
    return {
      ok: true,
      message: on ? "Check-in now needs the live QR from the check-in screen." : "Any copy of the check-in link works again.",
    };
  });
}

const minDaysOf = (fd: FormData): number | null => {
  if (str(fd, "completionRule") !== "minimum") return null;
  const n = Number(str(fd, "completionMinDays"));
  if (!Number.isInteger(n)) throw new AppError("INVALID_INPUT", "Enter the minimum number of days as a whole number.");
  return n;
};

/**
 * Saves the certificate options. The day and completion parts are independent: the form sends both, and
 * a part the form did not render (completion on a one-day event) is simply left alone.
 */
export async function certificateSettingsAction(
  eventId: string,
  _prev: FormState | null,
  fd: FormData,
): Promise<FormState> {
  return formAction(async () => {
    const actor = await requireHost();
    const hasCompletion = str(fd, "hasCompletion") === "1";
    const usePerDayTemplates = str(fd, "usePerDayTemplates") === "1";

    // Collect per-day templates if enabled
    const dayTemplates: Record<string, string | null> = {};
    if (usePerDayTemplates) {
      for (const [key, value] of fd.entries()) {
        if (key.startsWith("dayTemplate_")) {
          const dayId = key.replace("dayTemplate_", "");
          dayTemplates[dayId] = (value as string) || null;
        }
      }
    }

    await updateCertificateSettings(actor, eventId, {
      day: { 
        enabled: fd.get("dayEnabled") === "on", 
        templateId: !usePerDayTemplates ? (str(fd, "dayTemplateId") || null) : null,
      },
      dayTemplates: usePerDayTemplates ? dayTemplates : undefined,
      ...(hasCompletion
        ? {
            completion: {
              enabled: fd.get("completionEnabled") === "on",
              templateId: str(fd, "completionTemplateId") || null,
              minDays: minDaysOf(fd),
            },
          }
        : {}),
    });
    revalidatePath(`/organizer/events/${eventId}`, "layout");
    return { ok: true, message: "Certificate options saved." };
  });
}

export async function manualAttendanceAction(
  eventId: string,
  participantId: string,
  present: boolean,
  dayId?: string,
): Promise<FormState> {
  return formAction(async () => {
    await setAttendanceManually(await requireHost(), eventId, participantId, present, dayId);
    revalidatePath(`/organizer/events/${eventId}`, "layout");
  });
}

export async function bulkAttendanceAction(
  eventId: string,
  participantIds: string[],
  present: boolean,
  dayId?: string,
): Promise<FormState> {
  return formAction(async () => {
    const { setBulkAttendance } = await import("@/server/services/attendance.service");
    const result = await setBulkAttendance(await requireHost(), eventId, participantIds, present, dayId);
    revalidatePath(`/organizer/events/${eventId}`, "layout");
    return {
      ok: true,
      message: `${result.affected} participant(s) marked as ${present ? "present" : "absent"}.`,
      data: result,
    };
  });
}

const MAX_CSV_BYTES = 2 * 1024 * 1024;

async function readCsv(fd: FormData): Promise<string> {
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) throw new AppError("INVALID_INPUT", "Choose a CSV file to upload.");
  const name = file.name.toLowerCase();
  if (!name.endsWith(".csv") || !/(csv|excel|plain|octet-stream)/.test(file.type || "text/csv")) {
    throw new AppError("INVALID_INPUT", "Unsupported file. Upload a .csv file.");
  }
  if (file.size > MAX_CSV_BYTES) throw new AppError("INVALID_INPUT", "The CSV file is too large (maximum 2 MB).");
  const text = await file.text();
  if (text.includes("\u0000")) throw new AppError("INVALID_INPUT", "Unsupported file. Upload a text CSV file.");
  return text;
}

export interface PreviewData {
  csv: string;
  mapping?: ColumnMapping;
  summary: { total: number; valid: number; invalid: number; duplicates: number };
  rows: { line: number; status: "valid" | "invalid" | "duplicate"; errors: string[]; name?: string; email?: string }[];
}

export interface HeadersData {
  csv: string;
  headers: string[];
}

export async function parseCsvHeadersAction(_eventId: string, _prev: FormState | null, fd: FormData): Promise<FormState> {
  return formAction(async () => {
    await requireHost();
    const csv = await readCsv(fd);
    const result = parseCsvHeaders(csv);
    if ("error" in result) throw new AppError("INVALID_INPUT", result.error);
    const data: HeadersData = { csv, headers: result.headers };
    return { ok: true, data };
  });
}

export async function previewImportAction(eventId: string, _prev: FormState | null, fd: FormData): Promise<FormState> {
  return formAction(async () => {
    const actor = await requireHost();
    const csv = str(fd, "csv");
    if (!csv) throw new AppError("INVALID_INPUT", "CSV data is missing.");
    
    // Parse column mapping if provided
    const mappingJson = str(fd, "mapping");
    const mapping: ColumnMapping | undefined = mappingJson ? JSON.parse(mappingJson) : undefined;
    
    // NEW: Parse UI-selected days
    const selectedDaysJson = str(fd, "selectedDays");
    const selectedDays: number[] | null | undefined = selectedDaysJson ? JSON.parse(selectedDaysJson) : undefined;
    
    const result = await previewParticipantImport(actor, eventId, csv, mapping, selectedDays);
    const data: PreviewData = {
      csv,
      mapping,
      summary: result.summary,
      rows: result.rows.slice(0, 200).map((r) => ({
        line: r.line,
        status: r.status,
        errors: r.errors,
        name: r.data?.name,
        email: r.data?.email,
      })),
    };
    return { ok: true, data };
  });
}

export async function commitImportAction(eventId: string, _prev: FormState | null, fd: FormData): Promise<FormState> {
  return formAction(async () => {
    const actor = await requireHost();
    const csv = str(fd, "csv");
    if (!csv) throw new AppError("INVALID_INPUT", "Nothing to import.");
    
    // Parse column mapping if provided
    const mappingJson = str(fd, "mapping");
    const mapping: ColumnMapping | undefined = mappingJson ? JSON.parse(mappingJson) : undefined;
    
    // NEW: Parse UI-selected days
    const selectedDaysJson = str(fd, "selectedDays");
    const selectedDays: number[] | null | undefined = selectedDaysJson ? JSON.parse(selectedDaysJson) : undefined;
    
    const summary = await importParticipants(actor, eventId, csv, mapping, selectedDays);
    revalidatePath(`/organizer/events/${eventId}`, "layout");
    return { ok: true, data: summary };
  });
}

export async function revokeCertificateAction(certificateId: string, _prev: FormState | null, fd: FormData): Promise<FormState> {
  return formAction(async () => {
    await revokeCertificate(await requireHost(), certificateId, str(fd, "reason") || undefined);
    revalidatePath("/organizer/certificates");
    revalidatePath("/admin/certificates");
    return { ok: true, message: "Certificate revoked." };
  });
}

export async function removeParticipantAction(eventId: string, registrationId: string): Promise<FormState> {
  return formAction(async () => {
    await requireHost();
    await db.registration.delete({
      where: { id: registrationId, eventId },
    });
    revalidatePath(`/organizer/events/${eventId}`, "layout");
    return { ok: true, message: "Participant removed." };
  });
}

export async function bulkRemoveParticipantsAction(eventId: string, registrationIds: string[]): Promise<FormState> {
  return formAction(async () => {
    await requireHost();
    
    if (!Array.isArray(registrationIds) || registrationIds.length === 0) {
      throw new AppError("INVALID_INPUT", "At least one participant is required.");
    }
    
    if (registrationIds.length > 500) {
      throw new AppError("INVALID_INPUT", "At most 500 participants can be removed at once.");
    }
    
    const deleted = await db.registration.deleteMany({
      where: {
        id: { in: registrationIds },
        eventId,
      },
    });
    
    revalidatePath(`/organizer/events/${eventId}`, "layout");
    return { ok: true, message: `${deleted.count} participant(s) removed.` };
  });
}
