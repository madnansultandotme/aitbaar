import { describe, expect, it } from "vitest";
import { ticketAvailability, ticketTypeSchema, type TicketAvailability } from "@/lib/registration/tickets";
import { canChangeStatus, canGuestCancel, registrationState, statusForNewRegistration } from "@/lib/registration/state";
import { parseQuestionInput, readQuestion, type Question } from "@/lib/registration/questions";
import { normalizeSocial, normalizeWebsite, parseRegistrationInput, answerText } from "@/lib/registration/answers";
import { DEFAULT_FIELD_SETTINGS, parseFieldSettings, registrationSettingsSchema } from "@/lib/registration/settings";

const now = new Date("2026-12-10T12:00:00Z");
const open = { hiddenAt: null, capacity: null, salesStartAt: null, salesEndAt: null };

describe("ticket availability", () => {
  it("is on sale by default and hidden when hidden", () => {
    expect(ticketAvailability({ ticket: open, goingOnTicket: 0, now })).toBe("ON_SALE");
    expect(ticketAvailability({ ticket: { ...open, hiddenAt: now }, goingOnTicket: 0, now })).toBe("HIDDEN");
  });

  it("respects the sales window, with the end instant exclusive", () => {
    expect(ticketAvailability({ ticket: { ...open, salesStartAt: new Date("2026-12-11T00:00:00Z") }, goingOnTicket: 0, now })).toBe("NOT_YET");
    expect(ticketAvailability({ ticket: { ...open, salesStartAt: now }, goingOnTicket: 0, now })).toBe("ON_SALE");
    expect(ticketAvailability({ ticket: { ...open, salesEndAt: now }, goingOnTicket: 0, now })).toBe("ENDED");
    expect(ticketAvailability({ ticket: { ...open, salesEndAt: new Date(now.getTime() + 1) }, goingOnTicket: 0, now })).toBe("ON_SALE");
  });

  it("is sold out when GOING guests reach its capacity", () => {
    expect(ticketAvailability({ ticket: { ...open, capacity: 2 }, goingOnTicket: 1, now })).toBe("ON_SALE");
    expect(ticketAvailability({ ticket: { ...open, capacity: 2 }, goingOnTicket: 2, now })).toBe("SOLD_OUT");
  });

  it("validates ticket input", () => {
    expect(ticketTypeSchema.safeParse({ name: "Student", capacity: "30" }).data?.capacity).toBe(30);
    expect(ticketTypeSchema.safeParse({ name: "Student", capacity: "" }).data?.capacity).toBeNull();
    expect(ticketTypeSchema.safeParse({ name: "", capacity: null }).success).toBe(false);
    expect(ticketTypeSchema.safeParse({ name: "X", capacity: 0 }).success).toBe(false);
    expect(ticketTypeSchema.safeParse({ name: "X", capacity: 2.5 }).success).toBe(false);
    const bad = ticketTypeSchema.safeParse({ name: "X", salesStartAt: "2026-12-10T10:00:00Z", salesEndAt: "2026-12-10T09:00:00Z" });
    expect(bad.success).toBe(false);
    expect(bad.error?.issues[0].message).toBe("Sales must end after they start.");
  });
});

describe("registration state", () => {
  const base = {
    enabled: true,
    eventStatus: "PUBLISHED" as const,
    lastDay: new Date("2026-12-10T00:00:00Z"),
    capacity: null as number | null,
    going: 0,
    waitlistEnabled: false,
    tickets: ["ON_SALE"] as TicketAvailability[],
    now,
  };

  it("is open when switched on with a ticket on sale", () => {
    expect(registrationState(base)).toEqual({ state: "OPEN", reason: null });
  });

  it("closes when off, draft, completed, or after the last day", () => {
    expect(registrationState({ ...base, enabled: false }).reason).toBe("DISABLED");
    expect(registrationState({ ...base, eventStatus: "DRAFT" }).reason).toBe("NOT_PUBLIC");
    expect(registrationState({ ...base, eventStatus: "COMPLETED" }).reason).toBe("EVENT_COMPLETED");
    // The last day itself is still open; the day after is not.
    expect(registrationState({ ...base, now: new Date("2026-12-10T23:59:00Z") }).state).toBe("OPEN");
    expect(registrationState({ ...base, now: new Date("2026-12-11T00:00:00Z") }).reason).toBe("EVENT_ENDED");
  });

  it("closes when no visible ticket is on sale or sold out", () => {
    expect(registrationState({ ...base, tickets: ["NOT_YET", "ENDED"] }).reason).toBe("NOT_YET_ON_SALE");
    expect(registrationState({ ...base, tickets: ["ENDED", "HIDDEN"] }).reason).toBe("SALES_ENDED");
    expect(registrationState({ ...base, tickets: ["HIDDEN"] }).state).toBe("CLOSED");
  });

  it("uses the waitlist only when the whole event is full", () => {
    // One ticket sold out while another is on sale: still open (that ticket just shows Sold out).
    expect(registrationState({ ...base, tickets: ["SOLD_OUT", "ON_SALE"], waitlistEnabled: true }).state).toBe("OPEN");
    // Every visible ticket sold out.
    expect(registrationState({ ...base, tickets: ["SOLD_OUT", "HIDDEN"], waitlistEnabled: true }).state).toBe("WAITLIST");
    expect(registrationState({ ...base, tickets: ["SOLD_OUT", "ENDED"] }).state).toBe("FULL");
    // Event capacity reached.
    expect(registrationState({ ...base, capacity: 3, going: 3, waitlistEnabled: true }).state).toBe("WAITLIST");
    expect(registrationState({ ...base, capacity: 3, going: 3 }).state).toBe("FULL");
    expect(registrationState({ ...base, capacity: 3, going: 2 }).state).toBe("OPEN");
  });
});

describe("new registration status", () => {
  it("is GOING, or PENDING for an approval ticket", () => {
    expect(statusForNewRegistration({ state: "OPEN", ticket: "ON_SALE", requireApproval: false })).toEqual({ ok: true, status: "GOING" });
    expect(statusForNewRegistration({ state: "OPEN", ticket: "ON_SALE", requireApproval: true })).toEqual({ ok: true, status: "PENDING" });
  });

  it("joins the waitlist when the event is full and the waitlist is on", () => {
    expect(statusForNewRegistration({ state: "WAITLIST", ticket: "ON_SALE", requireApproval: true })).toEqual({ ok: true, status: "WAITLIST" });
    expect(statusForNewRegistration({ state: "WAITLIST", ticket: "SOLD_OUT", requireApproval: false })).toEqual({ ok: true, status: "WAITLIST" });
  });

  it("refuses closed, full, sold-out and unavailable tickets", () => {
    expect(statusForNewRegistration({ state: "CLOSED", ticket: "ON_SALE", requireApproval: false })).toEqual({ ok: false, reason: "CLOSED" });
    expect(statusForNewRegistration({ state: "FULL", ticket: "ON_SALE", requireApproval: false })).toEqual({ ok: false, reason: "FULL" });
    expect(statusForNewRegistration({ state: "OPEN", ticket: "SOLD_OUT", requireApproval: false })).toEqual({ ok: false, reason: "SOLD_OUT" });
    for (const t of ["HIDDEN", "NOT_YET", "ENDED"] as const) {
      expect(statusForNewRegistration({ state: "OPEN", ticket: t, requireApproval: false })).toEqual({ ok: false, reason: "TICKET_UNAVAILABLE" });
    }
  });
});

describe("organizer status changes and guest cancelling", () => {
  const base = { eventGoing: 0, eventCapacity: null as number | null, ticketGoing: 0, ticketCapacity: null as number | null, hasCertificates: false, hasAttendance: false };

  it("never approves past event or ticket capacity", () => {
    expect(canChangeStatus({ ...base, from: "PENDING", to: "GOING" })).toEqual({ ok: true });
    expect(canChangeStatus({ ...base, from: "PENDING", to: "GOING", eventGoing: 5, eventCapacity: 5 })).toEqual({ ok: false, reason: "EVENT_FULL" });
    expect(canChangeStatus({ ...base, from: "WAITLIST", to: "GOING", ticketGoing: 2, ticketCapacity: 2 })).toEqual({ ok: false, reason: "TICKET_FULL" });
    // Moving away from GOING never needs a seat.
    expect(canChangeStatus({ ...base, from: "GOING", to: "WAITLIST", eventGoing: 9, eventCapacity: 5 })).toEqual({ ok: true });
  });

  it("keeps a guest with certificates or verified attendance on GOING", () => {
    expect(canChangeStatus({ ...base, from: "GOING", to: "NOT_GOING", hasCertificates: true })).toEqual({ ok: false, reason: "HAS_CERTIFICATES" });
    expect(canChangeStatus({ ...base, from: "GOING", to: "WAITLIST", hasAttendance: true })).toEqual({ ok: false, reason: "HAS_ATTENDANCE" });
    expect(canChangeStatus({ ...base, from: "GOING", to: "GOING" })).toEqual({ ok: false, reason: "NO_CHANGE" });
  });

  it("lets guests cancel until they check in, when allowed", () => {
    expect(canGuestCancel({ allowGuestCancel: true, status: "GOING", checkedIn: false })).toBe(true);
    expect(canGuestCancel({ allowGuestCancel: true, status: "WAITLIST", checkedIn: false })).toBe(true);
    expect(canGuestCancel({ allowGuestCancel: true, status: "GOING", checkedIn: true })).toBe(false);
    expect(canGuestCancel({ allowGuestCancel: false, status: "GOING", checkedIn: false })).toBe(false);
    expect(canGuestCancel({ allowGuestCancel: true, status: "NOT_GOING", checkedIn: false })).toBe(false);
  });
});

describe("questions", () => {
  it("validates per-type settings", () => {
    expect(parseQuestionInput({ type: "SINGLE_CHOICE", label: "Size", config: { options: ["S", "M"] } }).ok).toBe(true);
    expect(parseQuestionInput({ type: "SINGLE_CHOICE", label: "Size", config: { options: [] } })).toMatchObject({ ok: false });
    expect(parseQuestionInput({ type: "MULTI_CHOICE", label: "Pick", config: { options: ["a", "A"] } })).toMatchObject({
      ok: false,
      error: "Options must be different from each other.",
    });
    expect(parseQuestionInput({ type: "TERMS", label: "Waiver", config: { content: "LINK", url: "http://x.com" } })).toMatchObject({ ok: false });
    expect(parseQuestionInput({ type: "TERMS", label: "Waiver", config: { content: "TEXT", text: "Be nice", requireSignature: true } }).ok).toBe(true);
    expect(parseQuestionInput({ type: "NUMBER", label: "Year", config: { min: 5, max: 1 } })).toMatchObject({ ok: false });
    expect(parseQuestionInput({ type: "SOCIAL", label: "IG", config: { platform: "MYSPACE" } })).toMatchObject({ ok: false });
    expect(parseQuestionInput({ type: "SHORT_TEXT", label: "", config: {} })).toMatchObject({ ok: false });
  });

  it("reads a stored question with broken settings as empty settings instead of failing", () => {
    const q = readQuestion({ id: "q", type: "SINGLE_CHOICE", label: "x", helpText: null, required: false, config: { nope: 1 } });
    expect(q.config).toEqual({});
  });
});

describe("registration answers", () => {
  const q = (id: string, type: Question["type"], config: unknown = {}, required = true): Question =>
    readQuestion({ id, type, label: `Q ${id}`, helpText: null, required, config });

  const questions: Question[] = [
    q("size", "SINGLE_CHOICE", { options: ["S", "M", "L"] }),
    q("topics", "MULTI_CHOICE", { options: ["AI", "Web", "Data"] }, false),
    q("year", "NUMBER", { min: 1, max: 5, integer: true }),
    q("terms", "TERMS", { content: "TEXT", text: "Rules", requireSignature: true }),
    q("li", "SOCIAL", { platform: "LINKEDIN" }, false),
    q("site", "WEBSITE", {}, false),
    q("dob", "DATE", {}, false),
    q("ok", "CHECKBOX", {}, false),
  ];
  const valid = {
    name: " Ayesha Khan ",
    email: " Ayesha@Example.COM ",
    answers: {
      size: "M",
      topics: ["Data", "AI", "AI"],
      year: "3",
      terms: { accepted: true, signature: "Ayesha Khan" },
      li: "@ayesha-k",
      site: "ayesha.dev",
      dob: "2004-02-29",
    },
  };

  it("cleans a valid submission and snapshots labels", () => {
    const r = parseRegistrationInput(valid, questions, DEFAULT_FIELD_SETTINGS);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.name).toBe("Ayesha Khan");
    expect(r.value.email).toBe("ayesha@example.com");
    const byId = Object.fromEntries(r.value.answers.map((a) => [a.questionId, a.value]));
    expect(byId.topics).toEqual(["AI", "Data"]);
    expect(byId.year).toBe(3);
    expect(byId.li).toBe("https://www.linkedin.com/in/ayesha-k");
    expect(byId.site).toBe("https://ayesha.dev/");
    expect(byId.terms).toEqual({ accepted: true, signature: "Ayesha Khan" });
    expect(r.value.answers.find((a) => a.questionId === "size")?.label).toBe("Q size");
    // Unticked optional checkbox is stored as "No".
    expect(byId.ok).toBe(false);
  });

  it("rejects missing, out-of-range and unknown answers", () => {
    const bad = (answers: Record<string, unknown>) =>
      parseRegistrationInput({ ...valid, answers: { ...valid.answers, ...answers } }, questions, DEFAULT_FIELD_SETTINGS);
    expect(bad({ size: "XL" })).toMatchObject({ ok: false, field: "size" });
    expect(bad({ size: "" })).toMatchObject({ ok: false, error: '"Q size" is required.' });
    expect(bad({ year: "9" })).toMatchObject({ ok: false, field: "year" });
    expect(bad({ year: "2.5" })).toMatchObject({ ok: false, field: "year" });
    expect(bad({ terms: { accepted: true, signature: "" } })).toMatchObject({ ok: false, field: "terms" });
    expect(bad({ terms: { accepted: false } })).toMatchObject({ ok: false, field: "terms" });
    expect(bad({ dob: "2026-02-30" })).toMatchObject({ ok: false, field: "dob" });
    expect(bad({ li: "https://evil.example.com/ayesha" })).toMatchObject({ ok: false, field: "li" });
    expect(bad({ site: "javascript:alert(1)" })).toMatchObject({ ok: false, field: "site" });
    expect(bad({ injected: "x" })).toMatchObject({ ok: false, error: "This form has changed. Reload the page and try again." });
  });

  it("drops blank optional answers", () => {
    const r = parseRegistrationInput({ ...valid, answers: { ...valid.answers, topics: [], li: "", site: " " } }, questions, DEFAULT_FIELD_SETTINGS);
    expect(r.ok && r.value.answers.map((a) => a.questionId)).not.toContain("topics");
  });

  it("applies fixed field settings", () => {
    const fields = parseFieldSettings({ phone: "REQUIRED", organization: "HIDDEN", role: "bogus" });
    expect(fields).toEqual({ phone: "REQUIRED", organization: "HIDDEN", role: "OPTIONAL" });
    expect(parseRegistrationInput(valid, questions, fields)).toMatchObject({ ok: false, field: "phone" });
    const r = parseRegistrationInput({ ...valid, phone: "0300 1234567", organization: "Ignored" }, questions, fields);
    expect(r.ok && r.value.phone).toBe("0300 1234567");
    expect(r.ok && r.value.organization).toBeNull();
    expect(parseRegistrationInput({ ...valid, email: "nope" }, questions, fields)).toMatchObject({ ok: false, field: "email" });
  });

  it("normalises websites and social handles", () => {
    expect(normalizeWebsite("http://example.com/a")).toBe("http://example.com/a");
    expect(normalizeWebsite("localhost")).toBeNull();
    expect(normalizeWebsite("ftp://example.com")).toBeNull();
    expect(normalizeSocial("X", "https://twitter.com/zeppelin")).toBe("https://twitter.com/zeppelin");
    expect(normalizeSocial("INSTAGRAM", "zeppelin.labs")).toBe("https://www.instagram.com/zeppelin.labs");
    expect(normalizeSocial("YOUTUBE", "@channel")).toBe("https://www.youtube.com/@channel");
  });

  it("formats answers as text", () => {
    expect(answerText(["a", "b"])).toBe("a; b");
    expect(answerText(true)).toBe("Yes");
    expect(answerText({ accepted: true, signature: null })).toBe("Accepted");
  });
});

describe("registration settings", () => {
  it("validates capacity and field settings", () => {
    const ok = registrationSettingsSchema.safeParse({
      enabled: true,
      capacity: "50",
      waitlistEnabled: true,
      allowGuestCancel: false,
      fields: { phone: "REQUIRED", organization: "OPTIONAL", role: "HIDDEN" },
    });
    expect(ok.data?.capacity).toBe(50);
    expect(registrationSettingsSchema.safeParse({ ...ok.data, capacity: -1 }).success).toBe(false);
    expect(registrationSettingsSchema.safeParse({ ...ok.data, fields: { phone: "MAYBE", organization: "OPTIONAL", role: "HIDDEN" } }).success).toBe(false);
  });
});
