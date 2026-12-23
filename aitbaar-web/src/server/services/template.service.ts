import { z } from "zod";
import { db } from "@/lib/db/client";
import { AppError } from "@/lib/errors";
import { assertTemplateAccess, type Actor } from "@/lib/auth/access";
import { getStorage, StorageKeys } from "@/lib/storage";
import { validateTemplateConfig } from "@/lib/certificates/template-config";
import type { ValidatedImage } from "@/lib/validation/image";
import { createId } from "@/lib/security/ids";
import { writeAudit } from "./audit.service";
import type { Prisma } from "@/generated/prisma/client";

const metaSchema = z.object({
  name: z.string().trim().min(2, "Template name is required").max(120),
  description: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((v) => (v ? v : null)),
});

export async function createCertificateTemplate(
  actor: Actor,
  input: { name: string; description?: string; image: ValidatedImage; configuration: unknown },
) {
  const meta = metaSchema.safeParse({ name: input.name, description: input.description });
  if (!meta.success) throw new AppError("INVALID_INPUT", meta.error.issues[0].message);
  const cfg = validateTemplateConfig(input.configuration, input.image.width, input.image.height);
  if (!cfg.ok) throw new AppError("INVALID_INPUT", cfg.errors[0]);

  const id = createId();
  const storage = getStorage();
  const key = StorageKeys.template(id, input.image.extension);
  await storage.upload(key, input.image.bytes, input.image.mimeType);

  try {
    return await db.$transaction(async (tx) => {
      const template = await tx.certificateTemplate.create({
        data: {
          id,
          name: meta.data.name,
          description: meta.data.description,
          imageKey: key,
          imageUrl: storage.getUrl(key),
          width: input.image.width,
          height: input.image.height,
          configuration: cfg.config as unknown as Prisma.InputJsonValue,
          createdById: actor.id,
        },
      });
      await writeAudit(
        { userId: actor.id, action: "TEMPLATE_CREATED", entityType: "CertificateTemplate", entityId: id, metadata: { name: template.name } },
        tx,
      );
      return template;
    });
  } catch (e) {
    await storage.delete(key).catch(() => undefined);
    throw e;
  }
}

export async function updateCertificateTemplate(
  actor: Actor,
  templateId: string,
  input: { name: string; description?: string; configuration: unknown; image?: ValidatedImage },
) {
  const existing = await db.certificateTemplate.findUnique({ where: { id: templateId } });
  assertTemplateAccess(actor, existing);
  const meta = metaSchema.safeParse({ name: input.name, description: input.description });
  if (!meta.success) throw new AppError("INVALID_INPUT", meta.error.issues[0].message);

  const width = input.image?.width ?? existing!.width;
  const height = input.image?.height ?? existing!.height;
  const cfg = validateTemplateConfig(input.configuration, width, height);
  if (!cfg.ok) throw new AppError("INVALID_INPUT", cfg.errors[0]);

  const storage = getStorage();
  let imageData: { imageKey: string; imageUrl: string; width: number; height: number } | undefined;
  if (input.image) {
    // New object key so already-issued certificates are never affected by a replaced background.
    const key = StorageKeys.template(`${templateId}-${createId().slice(-6)}`, input.image.extension);
    await storage.upload(key, input.image.bytes, input.image.mimeType);
    imageData = { imageKey: key, imageUrl: storage.getUrl(key), width, height };
  }

  return db.$transaction(async (tx) => {
    const template = await tx.certificateTemplate.update({
      where: { id: templateId },
      data: {
        name: meta.data.name,
        description: meta.data.description,
        configuration: cfg.config as unknown as Prisma.InputJsonValue,
        ...(imageData ?? {}),
      },
    });
    await writeAudit(
      { userId: actor.id, action: "TEMPLATE_UPDATED", entityType: "CertificateTemplate", entityId: templateId },
      tx,
    );
    return template;
  });
}

export async function getCertificateTemplate(actor: Actor, templateId: string) {
  const template = await db.certificateTemplate.findUnique({ where: { id: templateId } });
  assertTemplateAccess(actor, template);
  return template!;
}

export async function listTemplates(actor: Actor) {
  return db.certificateTemplate.findMany({
    where: actor.role === "ADMIN" ? {} : { createdById: actor.id },
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { events: true } } },
  });
}
