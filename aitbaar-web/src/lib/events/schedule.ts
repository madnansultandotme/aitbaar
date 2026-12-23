import { z } from "zod";

/** An event can run for at most a month. */
export const MAX_EVENT_DAYS = 31;

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const MIN_YEAR = 2000;
const MAX_YEAR = 2100;

/** Strict "YYYY-MM-DD" to a UTC-midnight Date. Rejects impossible dates such as 2026-02-30. */
export function parseDateOnly(value: string): Date | null {
  if (!DATE_ONLY.test(value)) return null;
  const [y, m, d] = value.split("-").map(Number);
  if (y < MIN_YEAR || y > MAX_YEAR) return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return date;
}

/** UTC calendar date as "YYYY-MM-DD". */
export function formatDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

const DAY_MS = 24 * 60 * 60 * 1000;

export type DateRangeResult = { ok: true; dates: string[] } | { ok: false; error: string };

/** Every date from start to end inclusive, as "YYYY-MM-DD" strings. */
export function generateDateRange(start: string, end: string): DateRangeResult {
  const s = parseDateOnly(start);
  const e = parseDateOnly(end);
  if (!s || !e) return { ok: false, error: "Enter a valid start and end date." };
  if (e < s) return { ok: false, error: "The end date must be on or after the start date." };
  const count = Math.round((e.getTime() - s.getTime()) / DAY_MS) + 1;
  if (count > MAX_EVENT_DAYS) return { ok: false, error: `An event can have at most ${MAX_EVENT_DAYS} days.` };
  return { ok: true, dates: Array.from({ length: count }, (_, i) => formatDateOnly(new Date(s.getTime() + i * DAY_MS))) };
}

const optionalTime = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:mm format")
  .or(z.literal(""))
  .nullish()
  .transform((v) => (v ? v : null));

const optionalLabel = z
  .string()
  .trim()
  .max(60, "Use at most 60 characters for a day name")
  .nullish()
  .transform((v) => (v ? v : null));

export const scheduleDaySchema = z
  .object({
    /** Present when editing an existing day. */
    id: z.string().min(1).max(40).optional(),
    date: z.union([z.string(), z.date()]).transform((value, ctx) => {
      const parsed =
        typeof value === "string"
          ? parseDateOnly(value.trim())
          : Number.isNaN(value.getTime())
            ? null
            : parseDateOnly(formatDateOnly(value));
      if (!parsed) {
        ctx.addIssue({ code: "custom", message: "Enter a valid date" });
        return z.NEVER;
      }
      return parsed;
    }),
    label: optionalLabel,
    startTime: optionalTime,
    endTime: optionalTime,
  })
  .refine((d) => !d.startTime || !d.endTime || d.endTime > d.startTime, {
    path: ["endTime"],
    message: "End time must be after start time",
  });

export const scheduleSchema = z
  .array(scheduleDaySchema)
  .min(1, "Add at least one day")
  .max(MAX_EVENT_DAYS, `An event can have at most ${MAX_EVENT_DAYS} days`)
  .superRefine((days, ctx) => {
    const seen = new Set<string>();
    days.forEach((d, index) => {
      const key = formatDateOnly(d.date);
      if (seen.has(key)) ctx.addIssue({ code: "custom", path: [index, "date"], message: "Two days have the same date" });
      seen.add(key);
    });
  });

export type ScheduleDay = z.infer<typeof scheduleDaySchema>;
export type NumberedDay = ScheduleDay & { dayNumber: number };

/** Orders days by date and numbers them 1..N. */
export function orderDays(days: ScheduleDay[]): NumberedDay[] {
  return [...days].sort((a, b) => a.date.getTime() - b.date.getTime()).map((d, i) => ({ ...d, dayNumber: i + 1 }));
}

/** First and last date of a schedule (used for an event's start and end). */
export function scheduleBounds(days: { date: Date }[]): { start: Date; end: Date } | null {
  if (days.length === 0) return null;
  const times = days.map((d) => d.date.getTime());
  return { start: new Date(Math.min(...times)), end: new Date(Math.max(...times)) };
}

// ───────── Display text ─────────

export function formatLongDate(date: Date): string {
  return new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" }).format(date);
}

export function formatShortDate(date: Date): string {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(date);
}

/** "Day 2 of 3". For a one-day event there is nothing to number, so it returns an empty string. */
export function dayOfTotal(dayNumber: number, totalDays: number): string {
  return totalDays > 1 ? `Day ${dayNumber} of ${totalDays}` : "";
}

/** Text for the certificate's day field: "Day 2 of 3 · Workshops · October 25, 2026" (parts that do not apply are left out). */
export function dayLabelText(day: { dayNumber: number; date: Date; label?: string | null }, totalDays: number): string {
  return [dayOfTotal(day.dayNumber, totalDays), day.label?.trim() || "", formatLongDate(day.date)].filter(Boolean).join(" · ");
}

/** "Oct 24" for one day, "Oct 24 – Oct 26" for a range. Years are shown when the range crosses years. */
export function scheduleRangeText(start: Date, end: Date): string {
  const sameDay = formatDateOnly(start) === formatDateOnly(end);
  if (sameDay) return formatLongDate(start);
  if (start.getUTCFullYear() !== end.getUTCFullYear()) return `${formatLongDate(start)} – ${formatLongDate(end)}`;
  return `${formatShortDate(start)} – ${formatShortDate(end)}, ${end.getUTCFullYear()}`;
}
