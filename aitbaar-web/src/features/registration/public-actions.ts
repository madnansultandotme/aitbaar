"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { formAction, str, type FormState } from "@/features/form-state";
import { ipFromHeaders } from "@/lib/security/rate-limit";
import { requireParticipant } from "@/lib/auth/participant-session";
import { cancelRegistration, confirmRegistration, requestRegistration } from "@/server/services/registration.service";

/**
 * Answers arrive as `q:<questionId>` fields (repeated for multiple choice) and `q:<questionId>:signature`
 * for a signed terms question. The service validates every value against the event's questions.
 */
function answersFrom(fd: FormData): Record<string, unknown> {
  const answers: Record<string, unknown> = {};
  const signatures: Record<string, string> = {};
  for (const key of new Set(fd.keys())) {
    if (!key.startsWith("q:")) continue;
    const rest = key.slice(2);
    if (rest.endsWith(":signature")) {
      signatures[rest.slice(0, -":signature".length)] = str(fd, key);
      continue;
    }
    const values = fd.getAll(key).filter((v): v is string => typeof v === "string");
    answers[rest] = values.length > 1 ? values : values[0];
  }
  for (const [id, signature] of Object.entries(signatures)) {
    answers[id] = { accepted: answers[id], signature };
  }
  return answers;
}

/** The public form: validates, then emails a confirmation link. The guest list changes only after it is used. */
export async function registerAction(eventSlug: string, _prev: FormState | null, fd: FormData): Promise<FormState> {
  return formAction(async () => {
    const result = await requestRegistration(
      eventSlug,
      {
        name: str(fd, "name"),
        email: str(fd, "email"),
        phone: str(fd, "phone"),
        organization: str(fd, "organization"),
        role: str(fd, "role"),
        ticketTypeId: str(fd, "ticketTypeId"),
        honeypot: str(fd, "company_website"),
        answers: answersFrom(fd),
      },
      { ip: ipFromHeaders(await headers()), defer: after },
    );
    return { ok: true, data: result };
  });
}

/** The guest pressed Confirm on the page the email link opened. */
export async function confirmRegistrationAction(token: string, _prev: FormState | null): Promise<FormState> {
  void _prev; // required by useActionState, not needed here
  return formAction(async () => {
    const result = await confirmRegistration(token, { ip: ipFromHeaders(await headers()) });
    return { ok: true, data: result };
  });
}

/** The participant comes from the verified portal session, never from the request. */
export async function cancelRegistrationAction(eventId: string): Promise<FormState> {
  return formAction(async () => {
    const participant = await requireParticipant();
    await cancelRegistration(participant.id, eventId);
    revalidatePath("/certificates");
    return { ok: true, message: "Your registration has been cancelled." };
  });
}
