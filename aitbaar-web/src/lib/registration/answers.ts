import { emailSchema } from "@/lib/validation/email";
import { FIELD_LABEL, FIXED_FIELDS, type FieldSettings, type FixedField } from "./settings";
import type { Question, QuestionConfig, QuestionType, SocialPlatform } from "./questions";

export type AnswerValue = string | string[] | boolean | number | { accepted: true; signature: string | null };

/** What is stored on Registration.answers. The label is a snapshot so answers stay readable after edits or deletion. */
export interface StoredAnswer {
  questionId: string;
  label: string;
  type: QuestionType;
  value: AnswerValue;
}

export interface RawRegistration {
  name?: unknown;
  email?: unknown;
  phone?: unknown;
  organization?: unknown;
  role?: unknown;
  /** Keyed by question id. */
  answers?: Record<string, unknown>;
}

export interface ParsedRegistration {
  name: string;
  email: string;
  phone: string | null;
  organization: string | null;
  role: string | null;
  answers: StoredAnswer[];
}

export type ParseResult = { ok: true; value: ParsedRegistration } | { ok: false; error: string; field?: string };

const FIXED_MAX: Record<FixedField, number> = { phone: 50, organization: 200, role: 100 };
const SHORT_TEXT_MAX = 500;
const LONG_TEXT_MAX = 2000;

const SOCIAL: Record<SocialPlatform, { hosts: string[]; profile: (handle: string) => string }> = {
  INSTAGRAM: { hosts: ["instagram.com"], profile: (h) => `https://www.instagram.com/${h}` },
  X: { hosts: ["x.com", "twitter.com"], profile: (h) => `https://x.com/${h}` },
  LINKEDIN: { hosts: ["linkedin.com"], profile: (h) => `https://www.linkedin.com/in/${h}` },
  YOUTUBE: { hosts: ["youtube.com", "youtu.be"], profile: (h) => `https://www.youtube.com/@${h}` },
};

const HANDLE = /^[A-Za-z0-9._-]{1,100}$/;

function text(v: unknown): string {
  return typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "";
}

function hostMatches(host: string, allowed: string[]): boolean {
  const h = host.toLowerCase().replace(/^www\./, "").replace(/^m\./, "");
  return allowed.some((a) => h === a || h.endsWith(`.${a}`));
}

/** "example.com" becomes "https://example.com/". Only http(s) links with a real host are accepted. */
export function normalizeWebsite(input: string): string | null {
  const v = input.trim();
  if (!v || v.length > 500) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (!url.hostname.includes(".") || url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}

/** Accepts "@name", "name" or a profile link on that platform, and returns the profile link. */
export function normalizeSocial(platform: SocialPlatform, input: string): string | null {
  const v = input.trim();
  if (!v || v.length > 500) return null;
  const rule = SOCIAL[platform];
  const handle = v.replace(/^@/, "");
  if (HANDLE.test(handle)) return rule.profile(handle);
  const site = normalizeWebsite(v);
  if (!site) return null;
  const url = new URL(site);
  if (!hostMatches(url.hostname, rule.hosts)) return null;
  url.protocol = "https:";
  return url.toString();
}

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

function validDateOnly(v: string): boolean {
  const m = DATE_ONLY.exec(v);
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.getUTCFullYear() === Number(m[1]) && d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[3]);
}

function truthy(v: unknown): boolean {
  return v === true || v === "on" || v === "true" || v === "1";
}

type One = { ok: true; value: AnswerValue | undefined } | { ok: false; error: string };

/** Validates one answer. `undefined` means "not answered" (allowed only for optional questions). */
function parseAnswer(q: Question, raw: unknown): One {
  const missing: One = q.required ? { ok: false, error: `"${q.label}" is required.` } : { ok: true, value: undefined };
  switch (q.type) {
    case "SHORT_TEXT":
    case "LONG_TEXT": {
      const v = text(raw);
      if (!v) return missing;
      const max = q.type === "SHORT_TEXT" ? SHORT_TEXT_MAX : LONG_TEXT_MAX;
      if (v.length > max) return { ok: false, error: `"${q.label}" can be at most ${max.toLocaleString("en")} characters.` };
      return { ok: true, value: v };
    }
    case "SINGLE_CHOICE": {
      const v = text(raw);
      if (!v) return missing;
      const { options } = q.config as QuestionConfig<"SINGLE_CHOICE">;
      if (!options.includes(v)) return { ok: false, error: `Choose one of the options for "${q.label}".` };
      return { ok: true, value: v };
    }
    case "MULTI_CHOICE": {
      const list = (Array.isArray(raw) ? raw : raw === undefined || raw === null || raw === "" ? [] : [raw]).map(text).filter(Boolean);
      if (list.length === 0) return missing;
      const { options } = q.config as QuestionConfig<"MULTI_CHOICE">;
      if (list.some((v) => !options.includes(v))) return { ok: false, error: `Choose from the options for "${q.label}".` };
      // Keep the organizer's option order, without repeats.
      return { ok: true, value: options.filter((o) => list.includes(o)) };
    }
    case "CHECKBOX": {
      const checked = truthy(raw);
      if (!checked && q.required) return { ok: false, error: `Tick "${q.label}" to continue.` };
      return { ok: true, value: checked };
    }
    case "TERMS": {
      const cfg = q.config as QuestionConfig<"TERMS">;
      const obj = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : { accepted: raw };
      const accepted = truthy(obj.accepted);
      if (!accepted) return q.required ? { ok: false, error: `Accept "${q.label}" to continue.` } : { ok: true, value: undefined };
      const signature = text(obj.signature);
      if (cfg.requireSignature && !signature) return { ok: false, error: `Type your name to sign "${q.label}".` };
      if (signature.length > 200) return { ok: false, error: "Signatures can be at most 200 characters." };
      return { ok: true, value: { accepted: true, signature: signature || null } };
    }
    case "WEBSITE": {
      const v = text(raw);
      if (!v) return missing;
      const url = normalizeWebsite(v);
      if (!url) return { ok: false, error: `Enter a valid website for "${q.label}".` };
      return { ok: true, value: url };
    }
    case "SOCIAL": {
      const v = text(raw);
      if (!v) return missing;
      const { platform } = q.config as QuestionConfig<"SOCIAL">;
      const url = normalizeSocial(platform, v);
      if (!url) return { ok: false, error: `Enter a valid profile or username for "${q.label}".` };
      return { ok: true, value: url };
    }
    case "NUMBER": {
      const v = text(raw);
      if (!v) return missing;
      const n = Number(v);
      const cfg = q.config as QuestionConfig<"NUMBER">;
      if (!Number.isFinite(n)) return { ok: false, error: `Enter a number for "${q.label}".` };
      if (cfg.integer && !Number.isInteger(n)) return { ok: false, error: `Enter a whole number for "${q.label}".` };
      if (cfg.min !== null && n < cfg.min) return { ok: false, error: `"${q.label}" must be at least ${cfg.min}.` };
      if (cfg.max !== null && n > cfg.max) return { ok: false, error: `"${q.label}" must be at most ${cfg.max}.` };
      return { ok: true, value: n };
    }
    case "DATE": {
      const v = text(raw);
      if (!v) return missing;
      if (!validDateOnly(v)) return { ok: false, error: `Enter a valid date for "${q.label}".` };
      return { ok: true, value: v };
    }
  }
}

/**
 * Validates a registration form submission against the event's current questions and field settings.
 * Answers for unknown questions are rejected (so a stale or tampered form cannot write arbitrary data),
 * hidden fixed fields are ignored, and blank optional answers are dropped.
 */
export function parseRegistrationInput(raw: RawRegistration, questions: Question[], fields: FieldSettings): ParseResult {
  const name = text(raw.name);
  if (!name) return { ok: false, error: "Enter your name.", field: "name" };
  if (name.length > 200) return { ok: false, error: "Names can be at most 200 characters.", field: "name" };

  const email = emailSchema.safeParse(typeof raw.email === "string" ? raw.email : "");
  if (!email.success) return { ok: false, error: "Enter a valid email address.", field: "email" };

  const fixed: Record<FixedField, string | null> = { phone: null, organization: null, role: null };
  for (const f of FIXED_FIELDS) {
    if (fields[f] === "HIDDEN") continue;
    const v = text(raw[f]);
    if (!v) {
      if (fields[f] === "REQUIRED") return { ok: false, error: `Enter your ${FIELD_LABEL[f].toLowerCase()}.`, field: f };
      continue;
    }
    if (v.length > FIXED_MAX[f]) return { ok: false, error: `${FIELD_LABEL[f]} can be at most ${FIXED_MAX[f]} characters.`, field: f };
    fixed[f] = v;
  }

  const given = raw.answers ?? {};
  const known = new Set(questions.map((q) => q.id));
  const unknown = Object.keys(given).find((k) => !known.has(k));
  if (unknown) return { ok: false, error: "This form has changed. Reload the page and try again." };

  const answers: StoredAnswer[] = [];
  for (const q of questions) {
    const r = parseAnswer(q, given[q.id]);
    if (!r.ok) return { ok: false, error: r.error, field: q.id };
    if (r.value !== undefined) answers.push({ questionId: q.id, label: q.label, type: q.type, value: r.value });
  }

  return { ok: true, value: { name, email: email.data, ...fixed, answers } };
}

/** Reads stored answers defensively (older or hand-edited rows must never crash a page). */
export function readStoredAnswers(raw: unknown): StoredAnswer[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (a): a is StoredAnswer =>
      !!a && typeof a === "object" && typeof (a as StoredAnswer).questionId === "string" && typeof (a as StoredAnswer).label === "string",
  );
}

/** Plain-text form of an answer, for tables and CSV. */
export function answerText(value: AnswerValue): string {
  if (Array.isArray(value)) return value.join("; ");
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") return String(value);
  if (typeof value === "object" && value) return value.signature ? `Accepted (signed: ${value.signature})` : "Accepted";
  return value;
}
