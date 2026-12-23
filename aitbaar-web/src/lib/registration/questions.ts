import { z } from "zod";

export const MAX_QUESTIONS = 30;

export const QUESTION_TYPES = [
  "SHORT_TEXT",
  "LONG_TEXT",
  "SINGLE_CHOICE",
  "MULTI_CHOICE",
  "CHECKBOX",
  "TERMS",
  "WEBSITE",
  "SOCIAL",
  "NUMBER",
  "DATE",
] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

export const QUESTION_TYPE_LABEL: Record<QuestionType, string> = {
  SHORT_TEXT: "Short text",
  LONG_TEXT: "Long text",
  SINGLE_CHOICE: "Choose one",
  MULTI_CHOICE: "Choose multiple",
  CHECKBOX: "Checkbox",
  TERMS: "Terms",
  WEBSITE: "Website",
  SOCIAL: "Social profile",
  NUMBER: "Number",
  DATE: "Date",
};

export const SOCIAL_PLATFORMS = ["INSTAGRAM", "X", "LINKEDIN", "YOUTUBE"] as const;
export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];

export const SOCIAL_LABEL: Record<SocialPlatform, string> = {
  INSTAGRAM: "Instagram",
  X: "X (Twitter)",
  LINKEDIN: "LinkedIn",
  YOUTUBE: "YouTube",
};

const httpsUrl = z
  .string()
  .trim()
  .max(500, "Links can be at most 500 characters.")
  .refine((v) => {
    try {
      return new URL(v).protocol === "https:";
    } catch {
      return false;
    }
  }, "Enter a full https:// link.");

const optionsSchema = z
  .array(z.string().trim().min(1, "Options cannot be empty.").max(100, "Options can be at most 100 characters."))
  .min(1, "Add at least one option.")
  .max(50, "A question can have at most 50 options.")
  .refine((opts) => new Set(opts.map((o) => o.toLowerCase())).size === opts.length, "Options must be different from each other.");

const empty = z.object({}).strip();

/** Per-type settings. Everything here is safe to show on the public form. */
export const questionConfigSchemas = {
  SHORT_TEXT: empty,
  LONG_TEXT: empty,
  SINGLE_CHOICE: z.object({ options: optionsSchema }),
  MULTI_CHOICE: z.object({ options: optionsSchema }),
  CHECKBOX: empty,
  TERMS: z.discriminatedUnion("content", [
    z.object({
      content: z.literal("TEXT"),
      text: z.string().trim().min(1, "Enter the terms.").max(10_000, "Terms can be at most 10,000 characters."),
      showBeforeAccept: z.boolean().default(false),
      requireSignature: z.boolean().default(false),
    }),
    z.object({
      content: z.literal("LINK"),
      url: httpsUrl,
      requireSignature: z.boolean().default(false),
    }),
  ]),
  WEBSITE: empty,
  SOCIAL: z.object({ platform: z.enum(SOCIAL_PLATFORMS) }),
  NUMBER: z
    .object({
      min: z.number().finite().nullable().default(null),
      max: z.number().finite().nullable().default(null),
      integer: z.boolean().default(false),
    })
    .refine((c) => c.min === null || c.max === null || c.min <= c.max, {
      message: "The minimum must not be greater than the maximum.",
      path: ["max"],
    }),
  DATE: empty,
} satisfies Record<QuestionType, z.ZodType>;

export type QuestionConfig<T extends QuestionType = QuestionType> = z.infer<(typeof questionConfigSchemas)[T]>;

export const questionInputSchema = z.object({
  type: z.enum(QUESTION_TYPES),
  label: z.string().trim().min(1, "Enter the question.").max(200, "Questions can be at most 200 characters."),
  helpText: z
    .string()
    .trim()
    .max(500, "Help text can be at most 500 characters.")
    .optional()
    .transform((v) => (v ? v : null)),
  required: z.boolean().default(false),
  config: z.unknown(),
});

export interface Question {
  id: string;
  type: QuestionType;
  label: string;
  helpText: string | null;
  required: boolean;
  config: QuestionConfig;
}

/** Validates a question from the organizer editor. Returns the cleaned question or the first error message. */
export function parseQuestionInput(
  raw: unknown,
): { ok: true; value: Omit<Question, "id"> } | { ok: false; error: string } {
  const base = questionInputSchema.safeParse(raw);
  if (!base.success) return { ok: false, error: base.error.issues[0]?.message ?? "Invalid question." };
  const config = questionConfigSchemas[base.data.type].safeParse(base.data.config ?? {});
  if (!config.success) return { ok: false, error: config.error.issues[0]?.message ?? "Invalid question settings." };
  return {
    ok: true,
    value: {
      type: base.data.type,
      label: base.data.label,
      helpText: base.data.helpText,
      required: base.data.required,
      config: config.data as QuestionConfig,
    },
  };
}

/** Reads a stored question. A config that no longer validates is treated as empty settings, never thrown. */
export function readQuestion(row: {
  id: string;
  type: QuestionType;
  label: string;
  helpText: string | null;
  required: boolean;
  config: unknown;
}): Question {
  const parsed = questionConfigSchemas[row.type].safeParse(row.config ?? {});
  return {
    id: row.id,
    type: row.type,
    label: row.label,
    helpText: row.helpText,
    required: row.required,
    config: (parsed.success ? parsed.data : {}) as QuestionConfig,
  };
}
