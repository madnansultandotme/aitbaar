import { z } from "zod";
import { capacitySchema } from "./tickets";

/** Guest details beyond name and email (which are always collected, as in Luma). */
export const FIXED_FIELDS = ["phone", "organization", "role"] as const;
export type FixedField = (typeof FIXED_FIELDS)[number];

export const FIELD_SETTINGS = ["REQUIRED", "OPTIONAL", "HIDDEN"] as const;
export type FieldSetting = (typeof FIELD_SETTINGS)[number];
export type FieldSettings = Record<FixedField, FieldSetting>;

export const FIELD_LABEL: Record<FixedField, string> = {
  phone: "Phone number",
  organization: "Organization or company",
  role: "Role",
};

export const DEFAULT_FIELD_SETTINGS: FieldSettings = { phone: "OPTIONAL", organization: "OPTIONAL", role: "OPTIONAL" };

/** Reads the stored JSON safely; anything unexpected falls back to "optional". */
export function parseFieldSettings(raw: unknown): FieldSettings {
  const out: FieldSettings = { ...DEFAULT_FIELD_SETTINGS };
  if (raw && typeof raw === "object") {
    for (const f of FIXED_FIELDS) {
      const v = (raw as Record<string, unknown>)[f];
      if (typeof v === "string" && (FIELD_SETTINGS as readonly string[]).includes(v)) out[f] = v as FieldSetting;
    }
  }
  return out;
}

export const registrationSettingsSchema = z.object({
  enabled: z.boolean(),
  capacity: capacitySchema,
  waitlistEnabled: z.boolean(),
  allowGuestCancel: z.boolean(),
  fields: z.object({
    phone: z.enum(FIELD_SETTINGS),
    organization: z.enum(FIELD_SETTINGS),
    role: z.enum(FIELD_SETTINGS),
  }),
});

export type RegistrationSettingsInput = z.infer<typeof registrationSettingsSchema>;
