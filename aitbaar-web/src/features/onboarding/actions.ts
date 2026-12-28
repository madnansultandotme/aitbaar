"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { formAction, type FormState } from "@/features/form-state";
import { requireAccount } from "@/lib/auth/authorization";
import { AppError } from "@/lib/errors";
import { db } from "@/lib/db/client";
import { z } from "zod";

const intentSchema = z.enum(["ATTEND_EVENTS", "HOST_EVENTS", "BOTH"]);

export async function completeOnboardingAction(_prev: FormState | null, formData: FormData): Promise<FormState> {
  return formAction(async () => {
    const user = await requireAccount();
    if (user.role !== "HOST") throw new AppError("FORBIDDEN", "Only member accounts can complete onboarding.");
    if (user.onboardingIntent) redirect("/dashboard");

    const parsed = intentSchema.safeParse(formData.get("intent"));
    if (!parsed.success) throw new AppError("INVALID_INPUT", "Choose what you want to do on Aitbaar.");

    await db.user.update({ where: { id: user.id }, data: { onboardingIntent: parsed.data } });
    revalidatePath("/dashboard");
    redirect("/dashboard");
  });
}
