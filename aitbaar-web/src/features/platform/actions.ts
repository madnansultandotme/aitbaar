"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/authorization";
import { formAction, str, type FormState } from "@/features/form-state";
import {
  bulkRequestOrganizerAccountDeletion,
  bulkSuspendOrganizers,
  reactivateOrganizer,
  requestOrganizerAccountDeletion,
  suspendOrganizer,
} from "@/server/services/organizer.service";

export async function suspendOrganizerAction(userId: string, _prev: FormState | null, fd: FormData): Promise<FormState> {
  return formAction(async () => {
    await suspendOrganizer(await requireAdmin(), userId, str(fd, "reason") || undefined);
    revalidatePath("/admin", "layout");
    return { ok: true, message: "Organizer suspended. They have been signed out and their public pages are offline." };
  });
}

export async function reactivateOrganizerAction(userId: string): Promise<FormState> {
  return formAction(async () => {
    await reactivateOrganizer(await requireAdmin(), userId);
    revalidatePath("/admin", "layout");
    return { ok: true, message: "Organizer reactivated." };
  });
}

export async function bulkSuspendOrganizersAction(_prev: FormState | null, fd: FormData): Promise<FormState> {
  return formAction(async () => {
    const count = await bulkSuspendOrganizers(
      await requireAdmin(),
      fd.getAll("userId").filter((value): value is string => typeof value === "string"),
      str(fd, "reason") || undefined,
    );
    revalidatePath("/admin", "layout");
    return { ok: true, message: `Suspended ${count} organizer account${count === 1 ? "" : "s"}; their sessions were revoked.` };
  });
}

export async function bulkDeleteOrganizersAction(_prev: FormState | null, fd: FormData): Promise<FormState> {
  return formAction(async () => {
    const count = await bulkRequestOrganizerAccountDeletion(
      await requireAdmin(),
      fd.getAll("userId").filter((value): value is string => typeof value === "string"),
      str(fd, "confirmation"),
      str(fd, "reason") || undefined,
    );
    revalidatePath("/admin", "layout");
    return { ok: true, message: `Scheduled deletion for ${count} organizer account${count === 1 ? "" : "s"}. Events and certificates were retained.` };
  });
}

export async function requestOrganizerDeletionAction(userId: string, _prev: FormState | null, fd: FormData): Promise<FormState> {
  return formAction(async () => {
    await requestOrganizerAccountDeletion(
      await requireAdmin(),
      userId,
      str(fd, "confirmationEmail"),
      str(fd, "reason") || undefined,
    );
    revalidatePath("/admin", "layout");
    return { ok: true, message: "Account deletion scheduled. Sign-in is revoked; the account can be restored for 90 days." };
  });
}
