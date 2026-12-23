import { z } from "zod";

export const FONT_FAMILIES = ["Montserrat", "Inter", "Poppins", "Roboto"] as const;
export type FontFamily = (typeof FONT_FAMILIES)[number];

/** Dynamic field kinds. New kinds can be appended without changing stored templates. */
export const FIELD_TYPES = [
  "participantName",
  "eventName",
  "eventDate",
  "certificateId",
  "organization",
  // Multi-day events. dayLabel is filled on day certificates ("Day 2 of 3 · October 25, 2026"),
  // attendanceSummary on completion certificates ("Attended 3 of 3 days"). Both render nothing otherwise.
  "dayLabel",
  "attendanceSummary",
] as const;
export type FieldType = (typeof FIELD_TYPES)[number];

export const FIELD_LABELS: Record<FieldType, string> = {
  participantName: "Participant name",
  eventName: "Event name",
  eventDate: "Event date",
  certificateId: "Certificate ID",
  organization: "Organization",
  dayLabel: "Day (multi-day events)",
  attendanceSummary: "Days attended (completion)",
};

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a 6-digit hex colour");

export const textFieldSchema = z
  .object({
    id: z.string().min(1).max(40),
    type: z.enum(FIELD_TYPES),
    /** All geometry is in pixels of the ORIGINAL background image. */
    x: z.number().min(0),
    y: z.number().min(0),
    width: z.number().positive(),
    height: z.number().positive(),
    fontFamily: z.enum(FONT_FAMILIES),
    fontSize: z.number().min(4).max(1000),
    fontWeight: z.number().int().min(100).max(900),
    fontStyle: z.enum(["normal", "italic"]),
    color: hexColor,
    letterSpacing: z.number().min(-20).max(100),
    horizontalAlign: z.enum(["left", "center", "right"]),
    verticalAlign: z.enum(["top", "center", "bottom"]),
    autoFit: z.boolean(),
    minFontSize: z.number().min(4).max(1000),
    maxFontSize: z.number().min(4).max(1000),
  })
  .refine((f) => f.minFontSize <= f.maxFontSize, {
    path: ["minFontSize"],
    message: "Minimum font size cannot exceed maximum",
  });

export const qrSchema = z.object({
  enabled: z.boolean(),
  x: z.number().min(0),
  y: z.number().min(0),
  size: z.number().min(40),
});

export const templateConfigSchema = z.object({
  version: z.literal(1),
  fields: z.array(textFieldSchema).min(1).max(20),
  qr: qrSchema,
});

export type TextField = z.infer<typeof textFieldSchema>;
export type TemplateConfig = z.infer<typeof templateConfigSchema>;

/** Throws a ZodError-free, readable message list. Returns the parsed config. */
export function validateTemplateConfig(
  input: unknown,
  imageWidth: number,
  imageHeight: number,
): { ok: true; config: TemplateConfig } | { ok: false; errors: string[] } {
  const parsed = templateConfigSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, errors: parsed.error.issues.map((i) => `${i.path.join(".") || "config"}: ${i.message}`) };
  }
  const config = parsed.data;
  const errors: string[] = [];
  if (!config.fields.some((f) => f.type === "participantName")) {
    errors.push("A participant name field is required.");
  }
  const ids = new Set<string>();
  for (const f of config.fields) {
    if (ids.has(f.id)) errors.push(`Duplicate field id "${f.id}".`);
    ids.add(f.id);
    if (f.x + f.width > imageWidth + 0.5 || f.y + f.height > imageHeight + 0.5) {
      errors.push(`Field "${f.id}" extends outside the certificate image.`);
    }
  }
  if (config.qr.enabled && (config.qr.x + config.qr.size > imageWidth + 0.5 || config.qr.y + config.qr.size > imageHeight + 0.5)) {
    errors.push("The verification QR code extends outside the certificate image.");
  }
  return errors.length ? { ok: false, errors } : { ok: true, config };
}

export function defaultTemplateConfig(width: number, height: number): TemplateConfig {
  const boxW = Math.round(width * 0.6);
  const boxH = Math.round(height * 0.1);
  const qrSize = Math.round(Math.min(width, height) * 0.1);
  return {
    version: 1,
    fields: [
      {
        id: "participantName",
        type: "participantName",
        x: Math.round((width - boxW) / 2),
        y: Math.round(height * 0.45),
        width: boxW,
        height: boxH,
        fontFamily: "Montserrat",
        fontSize: Math.round(boxH * 0.55),
        fontWeight: 700,
        fontStyle: "normal",
        color: "#000000",
        letterSpacing: 0,
        horizontalAlign: "center",
        verticalAlign: "center",
        autoFit: true,
        minFontSize: Math.max(8, Math.round(boxH * 0.25)),
        maxFontSize: Math.round(boxH * 0.7),
      },
    ],
    qr: { enabled: true, x: Math.round(width - qrSize - width * 0.04), y: Math.round(height - qrSize - height * 0.06), size: qrSize },
  };
}

export const PREVIEW_NAMES = [
  "Ali Khan",
  "Muhammad Adnan Sultan",
  "Abdul Rehman Bin Muhammad",
  "Alexandria Johnson-Smith",
] as const;
