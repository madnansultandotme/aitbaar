"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/authorization";
import { formAction, str, type FormState } from "@/features/form-state";
import { reactivateOrganizer, requestOrganizerAccountDeletion, suspendOrganizer } from "@/server/services/organizer.service";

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
