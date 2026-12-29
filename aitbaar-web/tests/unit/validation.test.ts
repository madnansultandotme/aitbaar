import { describe, expect, it } from "vitest";
import { isValidEmail, normalizeEmail } from "@/lib/validation/email";
import { validateParticipantCSV, validateParticipantCSVWithMapping } from "@/lib/validation/csv";
import { deriveCertificateCode, slugify } from "@/lib/validation/event";

describe("email normalization", () => {
  it("trims and lower-cases", () => {
    expect(normalizeEmail("  Ali.Khan@Example.COM ")).toBe("ali.khan@example.com");
  });
  it("validates shape", () => {
    expect(isValidEmail("a@b.co")).toBe(true);
    for (const bad of ["", "a", "a@b", "a@@b.com", "a b@c.com", "a@b..com"]) expect(isValidEmail(bad)).toBe(false);
  });
});

describe("participant CSV validation", () => {
  const DEFAULT_DAYS = 1; // For tests, assume single-day event

  it("accepts a valid file and normalizes emails", () => {
    const r = validateParticipantCSV("name,email,organization\nAli Khan, ALI@Example.com ,Zeppelin\n", DEFAULT_DAYS);
    expect(r.fatalError).toBeNull();
    expect(r.summary).toEqual({ total: 1, valid: 1, invalid: 0, duplicates: 0 });
    expect(r.rows[0].data?.email).toBe("ali@example.com");
    expect(r.rows[0].data?.organization).toBe("Zeppelin");
  });

  it("rejects empty and header-only files", () => {
    expect(validateParticipantCSV("", DEFAULT_DAYS).fatalError).toMatch(/empty/i);
    expect(validateParticipantCSV("name,email\n", DEFAULT_DAYS).fatalError).toMatch(/no data/i);
  });

  it("reports missing required columns", () => {
    expect(validateParticipantCSV("name,phone\nAli,1\n", DEFAULT_DAYS).fatalError).toMatch(/email/);
  });

  it("flags missing name, missing email and invalid email", () => {
    const r = validateParticipantCSV("name,email\n,a@b.co\nAli,\nSara,not-an-email\n", DEFAULT_DAYS);
    expect(r.rows.map((x) => x.status)).toEqual(["invalid", "invalid", "invalid"]);
    expect(r.rows[0].errors).toContain("Missing name");
    expect(r.rows[1].errors).toContain("Missing email");
    expect(r.rows[2].errors).toContain("Invalid email");
  });

  it("detects duplicate emails (case-insensitive) and duplicate registration IDs", () => {
    const r = validateParticipantCSV(
      "name,email,registration_id\nA,a@x.com,R1\nB,A@X.com,R2\nC,c@x.com,r1\nD,d@x.com,R4\n",
      DEFAULT_DAYS
    );
    expect(r.rows.map((x) => x.status)).toEqual(["valid", "duplicate", "duplicate", "valid"]);
    expect(r.summary.duplicates).toBe(2);
  });

  it("ignores fully empty rows", () => {
    const r = validateParticipantCSV("name,email\nAli,a@x.com\n,\n\nSara,s@x.com\n", DEFAULT_DAYS);
    expect(r.summary.total).toBe(2);
  });

  it("rejects malformed CSV", () => {
    expect(validateParticipantCSV('name,email\n"Ali,a@x.com\n', DEFAULT_DAYS).fatalError).toMatch(/malformed/i);
  });

  it("strictly validates selected event days and deduplicates valid day numbers", () => {
    const valid = validateParticipantCSV('name,email,days\nAli,a@x.com,"2,1,2"\n', 3);
    expect(valid.rows[0].data?.dayNumbers).toEqual([1, 2]);

    for (const days of [",", "1,,2", "1x", "1.5", "0", "4"]) {
      const result = validateParticipantCSV(`name,email,days\nAli,a@x.com,"${days}"\n`, 3);
      expect(result.rows[0].status, `days=${days}`).toBe("invalid");
    }
  });

  it("applies the same strict day validation to custom CSV column mappings", () => {
    const mapping = { name: "Full name", email: "Email address", days: "Selected days" };
    const invalid = validateParticipantCSVWithMapping(
      'Full name,Email address,Selected days\nAli,a@x.com,1x\n', mapping, 3,
    );
    expect(invalid.rows[0].status).toBe("invalid");
    const valid = validateParticipantCSVWithMapping(
      'Full name,Email address,Selected days\nAli,a@x.com,"3,1"\n', mapping, 3,
    );
    expect(valid.rows[0].data?.dayNumbers).toEqual([1, 3]);
  });
});

describe("event helpers", () => {
  it("slugifies", () => {
    expect(slugify("Hack Day 2026!")).toBe("hack-day-2026");
  });
  it("derives certificate codes", () => {
    expect(deriveCertificateCode("Hack Day 2026")).toBe("HD");
    expect(deriveCertificateCode("Hackathon")).toBe("HAC");
  });
});
