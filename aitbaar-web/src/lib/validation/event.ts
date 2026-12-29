import { z } from "zod";
import { scheduleSchema } from "@/lib/events/schedule";
import { EVENT_CATEGORY_VALUES } from "@/lib/events/categories";

export const CHECK_IN_MODES = ["EVENT_LINK", "DAY_LINKS"] as const;
export type CheckInModeValue = (typeof CHECK_IN_MODES)[number];

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null));

/**
 * Event details plus a schedule. The schedule is given as `days` (one or more). For convenience
 * a single day may instead be given as `date` with optional `startTime` / `endTime`; that shorthand
 * is reported back as `legacySingleDay` so an edit can update the existing day in place.
 */
export const eventInputSchema = z
  .object({
    name: z.string().trim().min(2, "Event name is required").max(150),
    description: optionalText(2000),
    location: optionalText(200),
    category: z.enum(EVENT_CATEGORY_VALUES).default("OTHER"),
    certificateCode: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9]{2,6}$/, "Use 2–6 letters or digits")
      .optional(),
    /** Only used when an event is created. Changing it later goes through setCheckInMode. */
    checkInMode: z.enum(CHECK_IN_MODES).optional(),
    days: z.array(z.unknown()).optional(),
    date: z.union([z.string(), z.date()]).optional(),
    startTime: z.string().optional(),
    endTime: z.string().optional(),
  })
  .transform((v, ctx) => {
    const legacy = !v.days;
    const rawDays = v.days ?? (v.date ? [{ date: v.date, startTime: v.startTime, endTime: v.endTime }] : null);
    if (!rawDays) {
      ctx.addIssue({ code: "custom", path: ["date"], message: "A valid date is required" });
      return z.NEVER;
    }
    const parsed = scheduleSchema.safeParse(rawDays);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      ctx.addIssue({ code: "custom", path: ["days", ...issue.path], message: issue.message });
      return z.NEVER;
    }
    return {
      name: v.name,
      description: v.description,
      location: v.location,
      category: v.category,
      certificateCode: v.certificateCode,
      checkInMode: v.checkInMode,
      days: parsed.data,
      legacySingleDay: legacy,
    };
  });

export type EventInput = z.infer<typeof eventInputSchema>;

export function slugify(input: string): string {
  return (
    input
      .normalize("NFKD")
      .replace(/[^\w\s-]/g, "")
      .trim()
      .toLowerCase()
      .replace(/[\s_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "event"
  );
}

/** "Hack Day 2026" → "HD" ; "Hackathon" → "HAC". */
export function deriveCertificateCode(name: string): string {
  const words = name
    .normalize("NFKD")
    .replace(/[^A-Za-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w && !/^\d+$/.test(w));
  if (words.length === 0) return "EVT";
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase().padEnd(2, "X");
  return words
    .slice(0, 4)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}
