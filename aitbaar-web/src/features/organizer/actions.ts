"use server";

import { revalidatePath } from "next/cache";
import { requireHost } from "@/lib/auth/authorization";
import { formAction, str, type FormState } from "@/features/form-state";
import { getOwnProfile, updateOwnProfile } from "@/server/services/organizer-profile.service";

export async function updateProfileAction(_prev: FormState | null, fd: FormData): Promise<FormState> {
  return formAction(async () => {
    const actor = await requireHost();
    const before = await getOwnProfile(actor);
    const updated = await updateOwnProfile(actor, {
      displayName: str(fd, "displayName"),
      slug: str(fd, "slug"),
      bio: str(fd, "bio"),
      website: str(fd, "website"),
      location: str(fd, "location"),
    });
    // The old and new public addresses, plus anything that links to them.
    revalidatePath(`/o/${before.slug}`, "layout");
    revalidatePath(`/o/${updated.slug}`, "layout");
    revalidatePath("/organizer", "layout");
    return { ok: true, message: "Your public page has been updated.", data: { slug: updated.slug } };
  });
}
