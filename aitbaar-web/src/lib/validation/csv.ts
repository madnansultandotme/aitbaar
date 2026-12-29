import Papa from "papaparse";
import { isValidEmail, normalizeEmail } from "./email";

export const CSV_MAX_BYTES = 2 * 1024 * 1024;
export const CSV_MAX_ROWS = 5000;

export interface ParticipantRow {
  name: string;
  email: string;
  registrationId?: string;
  phone?: string;
  organization?: string;
  role?: string;
  dayNumbers?: number[] | null; // null = all days, from CSV or UI selection
}

export type CsvRowStatus = "valid" | "invalid" | "duplicate";

export interface CsvRowResult {
  /** 1-based line number in the file (header = line 1). */
  line: number;
  status: CsvRowStatus;
  data: ParticipantRow | null;
  errors: string[];
}

export interface CsvValidationResult {
  /** Set when the file as a whole is unusable. */
  fatalError: string | null;
  rows: CsvRowResult[];
  summary: { total: number; valid: number; invalid: number; duplicates: number };
}

export interface ColumnMapping {
  name: string;
  email: string;
  registration_id?: string;
  phone?: string;
  organization?: string;
  role?: string;
  days?: string; // NEW: optional days column mapping
}

export interface ParsedCsvHeaders {
  headers: string[];
  rawText: string;
}

const REQUIRED = ["name", "email"] as const;
const OPTIONAL = ["registration_id", "phone", "organization", "role"] as const;
const KNOWN = new Set<string>([...REQUIRED, ...OPTIONAL]);

/**
 * Parse days string into day numbers array.
 * @param dayString - Comma-separated day numbers like "1,2,3" or "all"
 * @param totalDays - Total number of days in the event for validation
 * @returns null for "all days", array of day numbers, or throws error if invalid
 */
function parseDayNumbers(dayString: string | undefined, totalDays: number): number[] | null {
  const value = dayString?.trim();
  if (!value || value.toLowerCase() === "all") return null; // all days

  const parts = value.split(",").map((part) => part.trim());
  const numbers: number[] = [];

  for (const part of parts) {
    if (!/^\d+$/.test(part)) {
      throw new Error(`Invalid day number: ${part || "(empty)"}. Use comma-separated whole days from 1 to ${totalDays}.`);
    }
    const num = Number(part);
    if (!Number.isSafeInteger(num) || num < 1 || num > totalDays) {
      throw new Error(`Invalid day number: ${part}. Must be between 1 and ${totalDays}.`);
    }
    if (!numbers.includes(num)) numbers.push(num);
  }

  return numbers.sort((a, b) => a - b);
}

function fatal(message: string): CsvValidationResult {
  return { fatalError: message, rows: [], summary: { total: 0, valid: 0, invalid: 0, duplicates: 0 } };
}

function clean(value: string | undefined, max: number): string | undefined {
  const v = value?.trim();
  return v ? v.slice(0, max) : undefined;
}

/**
 * Parse CSV headers without validation. Used for the mapping step.
 */
export function parseCsvHeaders(text: string): ParsedCsvHeaders | { error: string } {
  const input = text.replace(/^\uFEFF/, "");
  if (!input.trim()) return { error: "The CSV file is empty." };
  if (Buffer.byteLength(input, "utf8") > CSV_MAX_BYTES) return { error: "The CSV file is too large (maximum 2 MB)." };

  const parsed = Papa.parse<Record<string, string>>(input, {
    header: true,
    preview: 1, // Only parse header
    skipEmptyLines: false,
    delimitersToGuess: [",", ";", "\t"],
  });

  const structural = parsed.errors.filter((e) => e.type === "Quotes");
  if (structural.length > 0) {
    return { error: `The CSV file is malformed (line ${(structural[0].row ?? 0) + 2}: ${structural[0].message}).` };
  }

  const headers = (parsed.meta.fields ?? []).filter(Boolean);
  if (headers.length === 0) return { error: "No columns found in the CSV file." };

  return { headers, rawText: input };
}

/**
 * Validate CSV with custom column mapping.
 */
export function validateParticipantCSVWithMapping(text: string, mapping: ColumnMapping, totalDays: number): CsvValidationResult {
  const input = text.replace(/^\uFEFF/, "");
  if (!input.trim()) return fatal("The CSV file is empty.");
  if (Buffer.byteLength(input, "utf8") > CSV_MAX_BYTES) return fatal("The CSV file is too large (maximum 2 MB).");

  const parsed = Papa.parse<Record<string, string>>(input, {
    header: true,
    skipEmptyLines: false,
    delimitersToGuess: [",", ";", "\t"],
  });

  const structural = parsed.errors.filter((e) => e.type === "Quotes");
  if (structural.length > 0) {
    return fatal(`The CSV file is malformed (line ${(structural[0].row ?? 0) + 2}: ${structural[0].message}).`);
  }

  const headers = (parsed.meta.fields ?? []).filter(Boolean);
  if (headers.length === 0) return fatal("No columns found in the CSV file.");

  // Validate required mappings
  if (!mapping.name) return fatal("Name column must be mapped.");
  if (!mapping.email) return fatal("Email column must be mapped.");
  if (!headers.includes(mapping.name)) return fatal(`Mapped name column "${mapping.name}" not found in CSV.`);
  if (!headers.includes(mapping.email)) return fatal(`Mapped email column "${mapping.email}" not found in CSV.`);

  const seenEmails = new Set<string>();
  const seenRegIds = new Set<string>();
  const rows: CsvRowResult[] = [];

  parsed.data.forEach((raw, index) => {
    const line = index + 2;
    const values = Object.values(raw).map((v) => (v ?? "").toString().trim());
    if (values.every((v) => v === "")) return; // empty row: ignored entirely

    const errors: string[] = [];
    const name = clean(raw[mapping.name], 200);
    const emailRaw = (raw[mapping.email] ?? "").trim();
    
    if (!name) errors.push("Missing name");
    if (!emailRaw) errors.push("Missing email");
    else if (!isValidEmail(emailRaw)) errors.push("Invalid email");

    // Parse days if mapped
    let dayNumbers: number[] | null = null;
    if (mapping.days && raw[mapping.days]) {
      try {
        dayNumbers = parseDayNumbers(raw[mapping.days], totalDays);
      } catch (err) {
        errors.push((err as Error).message);
      }
    }

    if (errors.length > 0) {
      rows.push({ line, status: "invalid", data: null, errors });
      return;
    }

    const email = normalizeEmail(emailRaw);
    const registrationId = mapping.registration_id ? clean(raw[mapping.registration_id], 100) : undefined;
    const dupes: string[] = [];
    if (seenEmails.has(email)) dupes.push("Duplicate email in file");
    if (registrationId && seenRegIds.has(registrationId.toLowerCase())) dupes.push("Duplicate registration ID in file");

    if (dupes.length > 0) {
      rows.push({ line, status: "duplicate", data: null, errors: dupes });
      return;
    }

    seenEmails.add(email);
    if (registrationId) seenRegIds.add(registrationId.toLowerCase());
    rows.push({
      line,
      status: "valid",
      errors: [],
      data: {
        name: name!,
        email,
        registrationId,
        phone: mapping.phone ? clean(raw[mapping.phone], 50) : undefined,
        organization: mapping.organization ? clean(raw[mapping.organization], 200) : undefined,
        role: mapping.role ? clean(raw[mapping.role], 100) : undefined,
        dayNumbers,
      },
    });
  });

  if (rows.length === 0) return fatal("The CSV file contains no data rows.");
  if (rows.length > CSV_MAX_ROWS) return fatal(`The CSV file has too many rows (maximum ${CSV_MAX_ROWS}).`);

  return {
    fatalError: null,
    rows,
    summary: {
      total: rows.length,
      valid: rows.filter((r) => r.status === "valid").length,
      invalid: rows.filter((r) => r.status === "invalid").length,
      duplicates: rows.filter((r) => r.status === "duplicate").length,
    },
  };
}

/** Pure validation of CSV text. No database access. Auto-detects standard column names. */
export function validateParticipantCSV(text: string, totalDays: number): CsvValidationResult {
  const input = text.replace(/^\uFEFF/, "");
  if (!input.trim()) return fatal("The CSV file is empty.");
  if (Buffer.byteLength(input, "utf8") > CSV_MAX_BYTES) return fatal("The CSV file is too large (maximum 2 MB).");

  const parsed = Papa.parse<Record<string, string>>(input, {
    header: true,
    skipEmptyLines: false,
    delimitersToGuess: [",", ";", "\t"],
    transformHeader: (h) => h.trim().toLowerCase().replace(/[\s-]+/g, "_"),
  });

  // UndetectableDelimiter is only a warning (e.g. header-only or single-column files).
  const structural = parsed.errors.filter((e) => e.type === "Quotes");
  if (structural.length > 0) {
    return fatal(`The CSV file is malformed (line ${(structural[0].row ?? 0) + 2}: ${structural[0].message}).`);
  }

  const headers = (parsed.meta.fields ?? []).filter(Boolean);
  const missing = REQUIRED.filter((c) => !headers.includes(c));
  if (missing.length > 0) return fatal(`Missing required column(s): ${missing.join(", ")}.`);
  if (!headers.some((h) => KNOWN.has(h))) return fatal("No recognised columns were found.");

  const seenEmails = new Set<string>();
  const seenRegIds = new Set<string>();
  const rows: CsvRowResult[] = [];

  parsed.data.forEach((raw, index) => {
    const line = index + 2;
    const values = Object.values(raw).map((v) => (v ?? "").toString().trim());
    if (values.every((v) => v === "")) return; // empty row: ignored entirely

    const errors: string[] = [];
    const name = clean(raw.name, 200);
    const emailRaw = (raw.email ?? "").trim();
    if (!name) errors.push("Missing name");
    if (!emailRaw) errors.push("Missing email");
    else if (!isValidEmail(emailRaw)) errors.push("Invalid email");

    // Parse days if present
    let dayNumbers: number[] | null = null;
    if (raw.days || raw.day) {
      try {
        dayNumbers = parseDayNumbers(raw.days || raw.day, totalDays);
      } catch (err) {
        errors.push((err as Error).message);
      }
    }

    if (errors.length > 0) {
      rows.push({ line, status: "invalid", data: null, errors });
      return;
    }

    const email = normalizeEmail(emailRaw);
    const registrationId = clean(raw.registration_id, 100);
    const dupes: string[] = [];
    if (seenEmails.has(email)) dupes.push("Duplicate email in file");
    if (registrationId && seenRegIds.has(registrationId.toLowerCase())) dupes.push("Duplicate registration ID in file");

    if (dupes.length > 0) {
      rows.push({ line, status: "duplicate", data: null, errors: dupes });
      return;
    }

    seenEmails.add(email);
    if (registrationId) seenRegIds.add(registrationId.toLowerCase());
    rows.push({
      line,
      status: "valid",
      errors: [],
      data: {
        name: name!,
        email,
        registrationId,
        phone: clean(raw.phone, 50),
        organization: clean(raw.organization, 200),
        role: clean(raw.role, 100),
        dayNumbers,
      },
    });
  });

  if (rows.length === 0) return fatal("The CSV file contains no data rows.");
  if (rows.length > CSV_MAX_ROWS) return fatal(`The CSV file has too many rows (maximum ${CSV_MAX_ROWS}).`);

  return {
    fatalError: null,
    rows,
    summary: {
      total: rows.length,
      valid: rows.filter((r) => r.status === "valid").length,
      invalid: rows.filter((r) => r.status === "invalid").length,
      duplicates: rows.filter((r) => r.status === "duplicate").length,
    },
  };
}
