import { describe, expect, it } from "vitest";
import {
  dayLabelText,
  dayOfTotal,
  formatDateOnly,
  generateDateRange,
  MAX_EVENT_DAYS,
  orderDays,
  parseDateOnly,
  scheduleBounds,
  scheduleRangeText,
  scheduleSchema,
} from "@/lib/events/schedule";
import {
  attendanceSummaryText,
  completionOffered,
  completionProgress,
  completionRuleText,
  requiredDays,
  validateMinDays,
} from "@/lib/certificates/completion";
import { publicEventPhase } from "@/lib/public-pages";
import { FIELD_LABELS, FIELD_TYPES, templateConfigSchema, defaultTemplateConfig } from "@/lib/certificates/template-config";

describe("date parsing", () => {
  it("accepts real calendar dates as UTC midnight", () => {
    expect(parseDateOnly("2026-10-24")?.toISOString()).toBe("2026-10-24T00:00:00.000Z");
    expect(formatDateOnly(parseDateOnly("2028-02-29")!)).toBe("2028-02-29"); // leap day
  });

  it("rejects impossible, malformed and out-of-range dates", () => {
    for (const bad of ["2026-02-30", "2027-02-29", "2026-13-01", "2026-00-10", "2026-1-5", "26-10-24", "", "tomorrow", "1999-12-31", "2101-01-01", "2026-10-24T10:00:00Z"]) {
      expect(parseDateOnly(bad), bad).toBeNull();
    }
  });
});

describe("date range shortcut", () => {
  it("includes both ends, across months and years", () => {
    expect(generateDateRange("2026-10-24", "2026-10-26")).toEqual({ ok: true, dates: ["2026-10-24", "2026-10-25", "2026-10-26"] });
    expect(generateDateRange("2026-10-30", "2026-11-02")).toEqual({ ok: true, dates: ["2026-10-30", "2026-10-31", "2026-11-01", "2026-11-02"] });
    expect(generateDateRange("2026-12-31", "2027-01-01")).toEqual({ ok: true, dates: ["2026-12-31", "2027-01-01"] });
    expect(generateDateRange("2028-02-28", "2028-03-01")).toEqual({ ok: true, dates: ["2028-02-28", "2028-02-29", "2028-03-01"] });
  });

  it("a single date is a one-day range", () => {
    expect(generateDateRange("2026-10-24", "2026-10-24")).toEqual({ ok: true, dates: ["2026-10-24"] });
  });

  it("rejects reversed, invalid and too-long ranges", () => {
    expect(generateDateRange("2026-10-26", "2026-10-24").ok).toBe(false);
    expect(generateDateRange("2026-02-30", "2026-03-02").ok).toBe(false);
    expect(generateDateRange("nope", "2026-03-02").ok).toBe(false);
    const max = generateDateRange("2026-01-01", "2026-01-31");
    expect(max.ok && max.dates.length).toBe(MAX_EVENT_DAYS);
    expect(generateDateRange("2026-01-01", "2026-02-01").ok).toBe(false); // 32 days
  });
});

describe("schedule validation", () => {
  const day = (date: string, extra: object = {}) => ({ date, ...extra });

  it("accepts one to 31 days and normalises optional fields", () => {
    const one = scheduleSchema.parse([day("2026-10-24")]);
    expect(one).toHaveLength(1);
    expect(one[0]).toMatchObject({ label: null, startTime: null, endTime: null });
    const many = scheduleSchema.parse(Array.from({ length: 31 }, (_, i) => day(formatDateOnly(new Date(Date.UTC(2026, 0, 1 + i))))));
    expect(many).toHaveLength(31);
    const full = scheduleSchema.parse([day("2026-10-24", { label: "  Workshops ", startTime: "09:00", endTime: "17:30" })]);
    expect(full[0]).toMatchObject({ label: "Workshops", startTime: "09:00", endTime: "17:30" });
  });

  it("treats empty strings as not set", () => {
    const [d] = scheduleSchema.parse([day("2026-10-24", { label: "", startTime: "", endTime: "" })]);
    expect(d).toMatchObject({ label: null, startTime: null, endTime: null });
  });

  it("rejects an empty schedule and more than 31 days", () => {
    expect(scheduleSchema.safeParse([]).success).toBe(false);
    const tooMany = Array.from({ length: 32 }, (_, i) => day(formatDateOnly(new Date(Date.UTC(2026, 0, 1 + i)))));
    expect(scheduleSchema.safeParse(tooMany).success).toBe(false);
  });

  it("rejects duplicate dates and says which row", () => {
    const r = scheduleSchema.safeParse([day("2026-10-24"), day("2026-10-25"), day("2026-10-24")]);
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].path).toEqual([2, "date"]);
  });

  it("rejects bad dates, times, and an end before the start", () => {
    expect(scheduleSchema.safeParse([day("2026-02-30")]).success).toBe(false);
    expect(scheduleSchema.safeParse([day("2026-10-24", { startTime: "25:00" })]).success).toBe(false);
    expect(scheduleSchema.safeParse([day("2026-10-24", { startTime: "9:00" })]).success).toBe(false);
    expect(scheduleSchema.safeParse([day("2026-10-24", { startTime: "10:00", endTime: "09:00" })]).success).toBe(false);
    expect(scheduleSchema.safeParse([day("2026-10-24", { startTime: "10:00", endTime: "10:00" })]).success).toBe(false);
    expect(scheduleSchema.safeParse([day("2026-10-24", { label: "x".repeat(61) })]).success).toBe(false);
  });

  it("accepts Date objects as well as strings", () => {
    const [d] = scheduleSchema.parse([{ date: new Date("2026-10-24T00:00:00Z") }]);
    expect(formatDateOnly(d.date)).toBe("2026-10-24");
    expect(scheduleSchema.safeParse([{ date: new Date("not a date") }]).success).toBe(false);
  });

  it("orders days by date and numbers them from 1, whatever order they were entered in", () => {
    const parsed = scheduleSchema.parse([day("2026-10-26"), day("2026-10-24", { id: "keep" }), day("2026-10-25")]);
    const ordered = orderDays(parsed);
    expect(ordered.map((d) => [formatDateOnly(d.date), d.dayNumber])).toEqual([
      ["2026-10-24", 1],
      ["2026-10-25", 2],
      ["2026-10-26", 3],
    ]);
    expect(ordered[0].id).toBe("keep"); // ids survive reordering
    expect(scheduleBounds(ordered)).toEqual({ start: ordered[0].date, end: ordered[2].date });
    expect(scheduleBounds([])).toBeNull();
  });
});

describe("display text", () => {
  const d = (s: string) => parseDateOnly(s)!;

  it("numbers days only for multi-day events", () => {
    expect(dayOfTotal(2, 3)).toBe("Day 2 of 3");
    expect(dayOfTotal(1, 1)).toBe("");
  });

  it("builds the certificate day text, leaving out what does not apply", () => {
    expect(dayLabelText({ dayNumber: 2, date: d("2026-10-25"), label: "Workshops" }, 3)).toBe("Day 2 of 3 · Workshops · October 25, 2026");
    expect(dayLabelText({ dayNumber: 2, date: d("2026-10-25"), label: null }, 3)).toBe("Day 2 of 3 · October 25, 2026");
    expect(dayLabelText({ dayNumber: 1, date: d("2026-10-24"), label: "  " }, 1)).toBe("October 24, 2026");
  });

  it("describes a schedule range", () => {
    expect(scheduleRangeText(d("2026-10-24"), d("2026-10-24"))).toBe("October 24, 2026");
    expect(scheduleRangeText(d("2026-10-24"), d("2026-10-26"))).toBe("Oct 24 – Oct 26, 2026");
    expect(scheduleRangeText(d("2026-12-30"), d("2027-01-02"))).toBe("December 30, 2026 – January 2, 2027");
  });
});

describe("completion rule", () => {
  it("is only offered for events of two or more days", () => {
    expect(completionOffered(1)).toBe(false);
    expect(completionOffered(2)).toBe(true);
    expect(completionOffered(31)).toBe(true);
  });

  it("defaults to every day and clamps an organizer's minimum", () => {
    expect(requiredDays(3, null)).toBe(3);
    expect(requiredDays(3, undefined)).toBe(3);
    expect(requiredDays(3, 2)).toBe(2);
    expect(requiredDays(3, 3)).toBe(3);
    expect(requiredDays(3, 9)).toBe(3); // above the total
    expect(requiredDays(3, 1)).toBe(2); // below the floor
    expect(requiredDays(3, 0)).toBe(2);
    expect(requiredDays(2, 2)).toBe(2);
  });

  it("validates the organizer's minimum", () => {
    expect(validateMinDays(null, 3)).toBeNull();
    expect(validateMinDays(undefined, 1)).toBeNull();
    expect(validateMinDays(2, 3)).toBeNull();
    expect(validateMinDays(3, 3)).toBeNull();
    expect(validateMinDays(1, 3)).toMatch(/at least 2/);
    expect(validateMinDays(4, 3)).toMatch(/cannot be more than/);
    expect(validateMinDays(2.5, 3)).toMatch(/whole number/);
    expect(validateMinDays(2, 1)).toMatch(/at least two days/);
  });

  it("with the default rule it is available right after the last required day, without waiting for completion", () => {
    const p = (attended: number, eventCompleted = false) => completionProgress({ attended, totalDays: 3, minDays: null, eventCompleted });
    expect(p(2)).toMatchObject({ required: 3, requirementMet: false, available: false, missing: 1, waitingForEventCompletion: false });
    expect(p(3)).toMatchObject({ requirementMet: true, available: true, missing: 0, waitingForEventCompletion: false });
    expect(p(3, true).available).toBe(true);
  });

  it("with a lower minimum it waits until the organizer completes the event", () => {
    const p = (attended: number, eventCompleted: boolean) => completionProgress({ attended, totalDays: 3, minDays: 2, eventCompleted });
    expect(p(1, true)).toMatchObject({ requirementMet: false, available: false, missing: 1 });
    expect(p(2, false)).toMatchObject({ requirementMet: true, available: false, waitingForEventCompletion: true });
    expect(p(2, true)).toMatchObject({ available: true, waitingForEventCompletion: false });
    expect(p(3, false)).toMatchObject({ available: false, waitingForEventCompletion: true }); // still waits, the rule is "minimum"
    expect(p(3, true).available).toBe(true);
  });

  it("a minimum equal to the total behaves like the default", () => {
    const r = completionProgress({ attended: 3, totalDays: 3, minDays: 3, eventCompleted: false });
    expect(r).toMatchObject({ available: true, waitingForEventCompletion: false });
  });

  it("never reports more attended days than exist, or negative counts", () => {
    expect(completionProgress({ attended: 9, totalDays: 3, minDays: null, eventCompleted: false }).attended).toBe(3);
    expect(completionProgress({ attended: -2, totalDays: 3, minDays: null, eventCompleted: false })).toMatchObject({ attended: 0, missing: 3 });
  });

  it("describes the rule and the summary in plain words", () => {
    expect(completionRuleText(3, null)).toBe("attending all 3 days");
    expect(completionRuleText(3, 3)).toBe("attending all 3 days");
    expect(completionRuleText(3, 2)).toBe("attending at least 2 of 3 days");
    expect(attendanceSummaryText(3, 3)).toBe("Attended 3 of 3 days");
    expect(attendanceSummaryText(1, 1)).toBe("Attended 1 of 1 day");
  });
});

describe("public event phase over a schedule", () => {
  const at = (s: string) => new Date(`${s}T12:00:00Z`);
  const ev = (start: string, end: string, status: "PUBLISHED" | "COMPLETED" = "PUBLISHED", attendanceStatus: "OPEN" | "CLOSED" = "CLOSED") => ({
    startDate: parseDateOnly(start)!,
    endDate: parseDateOnly(end)!,
    status,
    attendanceStatus,
  });

  it("one-day events behave as before", () => {
    expect(publicEventPhase(ev("2026-10-25", "2026-10-25"), at("2026-10-24"))).toBe("UPCOMING");
    expect(publicEventPhase(ev("2026-10-25", "2026-10-25"), at("2026-10-25"))).toBe("TODAY");
    expect(publicEventPhase(ev("2026-10-25", "2026-10-25"), at("2026-10-26"))).toBe("PAST");
  });

  it("a multi-day event is 'today' for its whole run, including the last day", () => {
    const e = ev("2026-10-24", "2026-10-26");
    expect(publicEventPhase(e, at("2026-10-23"))).toBe("UPCOMING");
    for (const day of ["2026-10-24", "2026-10-25", "2026-10-26"]) expect(publicEventPhase(e, at(day)), day).toBe("TODAY");
    expect(publicEventPhase(e, at("2026-10-27"))).toBe("PAST");
  });

  it("an open check-in or a completed status wins over the dates", () => {
    expect(publicEventPhase(ev("2026-10-24", "2026-10-26", "PUBLISHED", "OPEN"), at("2026-12-01"))).toBe("CHECKIN_OPEN");
    expect(publicEventPhase(ev("2026-10-24", "2026-10-26", "COMPLETED"), at("2026-10-25"))).toBe("COMPLETED");
  });
});

describe("certificate template fields for multi-day events", () => {
  it("includes the new field types with labels", () => {
    expect(FIELD_TYPES).toContain("dayLabel");
    expect(FIELD_TYPES).toContain("attendanceSummary");
    for (const t of FIELD_TYPES) expect(FIELD_LABELS[t]).toBeTruthy();
  });

  it("accepts a config that uses them, and still accepts templates saved before they existed", () => {
    const config = defaultTemplateConfig(1600, 1131);
    const base = config.fields[0];
    const withNew = { ...config, fields: [...config.fields, { ...base, id: "dayLabel", type: "dayLabel", y: 700 }, { ...base, id: "attendanceSummary", type: "attendanceSummary", y: 800 }] };
    expect(templateConfigSchema.safeParse(withNew).success).toBe(true);
    expect(templateConfigSchema.safeParse(config).success).toBe(true);
  });
});
