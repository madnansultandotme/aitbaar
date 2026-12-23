"use server";

import { revalidatePath } from "next/cache";
import { requireHost } from "@/lib/auth/authorization";
import { AppError } from "@/lib/errors";
import { formAction, str, type FormState } from "@/features/form-state";
import {
  addQuestion,
  createTicketType,
  deleteQuestion,
  deleteTicketType,
  moveQuestion,
  moveTicketType,
  setTicketTypeHidden,
  updateQuestion,
  updateRegistrationSettings,
  updateTicketType,
} from "@/server/services/registration-settings.service";
import { approveAllPending, changeRegistrationStatus } from "@/server/services/registration.service";
import { updateGuestDetails } from "@/server/services/participant.service";

const on = (fd: FormData, key: string) => fd.get(key) === "on";
const refresh = (eventId: string) => revalidatePath(`/organizer/events/${eventId}`, "layout");

function json(fd: FormData, key: string): unknown {
  const raw = str(fd, key);
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw new AppError("INVALID_INPUT", "The question settings could not be read. Please try again.");
  }
}

export async function registrationSettingsAction(eventId: string, _prev: FormState | null, fd: FormData): Promise<FormState> {
  return formAction(async () => {
    const actor = await requireHost();
    await updateRegistrationSettings(actor, eventId, {
      enabled: on(fd, "enabled"),
      capacity: str(fd, "capacity"),
      waitlistEnabled: on(fd, "waitlistEnabled"),
      allowGuestCancel: on(fd, "allowGuestCancel"),
      fields: { phone: str(fd, "field_phone"), organization: str(fd, "field_organization"), role: str(fd, "field_role") },
    });
    refresh(eventId);
    return { ok: true, message: "Registration settings saved. Changes apply to new registrations." };
  });
}

/** Sales times arrive as ISO strings: the browser converts its local `datetime-local` value before submitting. */
function ticketFields(fd: FormData) {
  return {
    name: str(fd, "name"),
    description: str(fd, "description"),
    capacity: str(fd, "capacity"),
    salesStartAt: str(fd, "salesStartAt"),
    salesEndAt: str(fd, "salesEndAt"),
    requireApproval: on(fd, "requireApproval"),
  };
}

export async function saveTicketTypeAction(eventId: string, ticketId: string | null, _prev: FormState | null, fd: FormData): Promise<FormState> {
  return formAction(async () => {
    const actor = await requireHost();
    if (ticketId) await updateTicketType(actor, eventId, ticketId, ticketFields(fd));
    else await createTicketType(actor, eventId, ticketFields(fd));
    refresh(eventId);
    return { ok: true, message: ticketId ? "Ticket type saved." : "Ticket type added." };
  });
}

export async function ticketTypeCommandAction(
  eventId: string,
  ticketId: string,
  command: "up" | "down" | "hide" | "show" | "delete",
): Promise<FormState> {
  return formAction(async () => {
    const actor = await requireHost();
    if (command === "up" || command === "down") await moveTicketType(actor, eventId, ticketId, command);
    else if (command === "hide" || command === "show") await setTicketTypeHidden(actor, eventId, ticketId, command === "hide");
    else if (command === "delete") await deleteTicketType(actor, eventId, ticketId);
    else throw new AppError("INVALID_INPUT", "Invalid request.");
    refresh(eventId);
  });
}

export async function saveQuestionAction(eventId: string, questionId: string | null, _prev: FormState | null, fd: FormData): Promise<FormState> {
  return formAction(async () => {
    const actor = await requireHost();
    const input = {
      type: str(fd, "type"),
      label: str(fd, "label"),
      helpText: str(fd, "helpText"),
      required: on(fd, "required"),
      config: json(fd, "config"),
    };
    if (questionId) await updateQuestion(actor, eventId, questionId, input);
    else await addQuestion(actor, eventId, input);
    refresh(eventId);
    return { ok: true, message: questionId ? "Question saved." : "Question added." };
  });
}

/** Approve, decline, waitlist or change a guest's status. Capacity checks happen in the service. */
export async function changeGuestStatusAction(
  eventId: string,
  registrationId: string,
  to: "GOING" | "PENDING" | "WAITLIST" | "NOT_GOING",
  reason?: "DECLINED" | "CANCELLED",
): Promise<FormState> {
  return formAction(async () => {
    const actor = await requireHost();
    await changeRegistrationStatus(actor, eventId, registrationId, to, reason ?? "DECLINED");
    refresh(eventId);
  });
}

/** Correct a guest's details for this event only. Issued certificates keep the name they were printed with. */
export async function updateGuestDetailsAction(eventId: string, registrationId: string, _prev: FormState | null, fd: FormData): Promise<FormState> {
  return formAction(async () => {
    const actor = await requireHost();
    await updateGuestDetails(actor, eventId, registrationId, {
      name: str(fd, "name"),
      phone: str(fd, "phone"),
      organization: str(fd, "organization"),
      role: str(fd, "role"),
    });
    refresh(eventId);
    return { ok: true, message: "Guest details saved." };
  });
}

export async function approveAllPendingAction(eventId: string): Promise<FormState> {
  return formAction(async () => {
    const actor = await requireHost();
    const { approved, remaining } = await approveAllPending(actor, eventId);
    refresh(eventId);
    return {
      ok: true,
      message:
        remaining > 0
          ? `Approved ${approved}. ${remaining} still pending because the event or their ticket is full.`
          : `Approved ${approved} pending guest${approved === 1 ? "" : "s"}.`,
    };
  });
}

export async function questionCommandAction(eventId: string, questionId: string, command: "up" | "down" | "delete"): Promise<FormState> {
  return formAction(async () => {
    const actor = await requireHost();
    if (command === "up" || command === "down") await moveQuestion(actor, eventId, questionId, command);
    else if (command === "delete") await deleteQuestion(actor, eventId, questionId);
    else throw new AppError("INVALID_INPUT", "Invalid request.");
    refresh(eventId);
  });
}
