"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireHost } from "@/lib/auth/authorization";
import { AppError } from "@/lib/errors";
import { formAction, str, type FormState } from "@/features/form-state";
import { createCertificateTemplate, updateCertificateTemplate } from "@/server/services/template.service";
import { validateTemplateImage } from "@/lib/validation/image";

async function readImage(fd: FormData, required: boolean) {
  const file = fd.get("image");
  if (!(file instanceof File) || file.size === 0) {
    if (required) throw new AppError("INVALID_INPUT", "Upload a PNG or JPG certificate background.");
    return undefined;
  }
  return validateTemplateImage({ name: file.name, type: file.type, bytes: new Uint8Array(await file.arrayBuffer()) });
}

function parseConfig(fd: FormData): unknown {
  try {
    return JSON.parse(str(fd, "configuration"));
  } catch {
    throw new AppError("INVALID_INPUT", "The template configuration is invalid.");
  }
}

export async function createTemplateAction(_prev: FormState | null, fd: FormData): Promise<FormState> {
  return formAction(async () => {
    const actor = await requireHost();
    const image = await readImage(fd, true);
    const template = await createCertificateTemplate(actor, {
      name: str(fd, "name"),
      description: str(fd, "description"),
      image: image!,
      configuration: parseConfig(fd),
    });
    revalidatePath("/organizer/templates");
    redirect(`/organizer/templates/${template.id}`);
  });
}

export async function updateTemplateAction(templateId: string, _prev: FormState | null, fd: FormData): Promise<FormState> {
  return formAction(async () => {
    const actor = await requireHost();
    await updateCertificateTemplate(actor, templateId, {
      name: str(fd, "name"),
      description: str(fd, "description"),
      image: await readImage(fd, false),
      configuration: parseConfig(fd),
    });
    revalidatePath("/organizer/templates");
    revalidatePath(`/organizer/templates/${templateId}`);
    return { ok: true, message: "Template saved." };
  });
}

/** Validates a chosen file and returns its real pixel size so the editor can lay out fields. */
export async function inspectTemplateImageAction(fd: FormData): Promise<FormState> {
  return formAction(async () => {
    await requireHost();
    const image = await readImage(fd, true);
    return { ok: true, data: { width: image!.width, height: image!.height } };
  });
}
