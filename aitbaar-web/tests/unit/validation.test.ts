import { describe, expect, it } from "vitest";
import { isValidEmail, normalizeEmail } from "@/lib/validation/email";
import { validateParticipantCSV } from "@/lib/validation/csv";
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
  it("accepts a valid file and normalizes emails", () => {
    const r = validateParticipantCSV("name,email,organization\nAli Khan, ALI@Example.com ,Zeppelin\n");
    expect(r.fatalError).toBeNull();
    expect(r.summary).toEqual({ total: 1, valid: 1, invalid: 0, duplicates: 0 });
    expect(r.rows[0].data?.email).toBe("ali@example.com");
    expect(r.rows[0].data?.organization).toBe("Zeppelin");
  });

  it("rejects empty and header-only files", () => {
    expect(validateParticipantCSV("").fatalError).toMatch(/empty/i);
    expect(validateParticipantCSV("name,email\n").fatalError).toMatch(/no data/i);
  });

  it("reports missing required columns", () => {
    expect(validateParticipantCSV("name,phone\nAli,1\n").fatalError).toMatch(/email/);
  });

  it("flags missing name, missing email and invalid email", () => {
    const r = validateParticipantCSV("name,email\n,a@b.co\nAli,\nSara,not-an-email\n");
    expect(r.rows.map((x) => x.status)).toEqual(["invalid", "invalid", "invalid"]);
    expect(r.rows[0].errors).toContain("Missing name");
    expect(r.rows[1].errors).toContain("Missing email");
    expect(r.rows[2].errors).toContain("Invalid email");
  });

  it("detects duplicate emails (case-insensitive) and duplicate registration IDs", () => {
    const r = validateParticipantCSV(
      "name,email,registration_id\nA,a@x.com,R1\nB,A@X.com,R2\nC,c@x.com,r1\nD,d@x.com,R4\n",
    );
    expect(r.rows.map((x) => x.status)).toEqual(["valid", "duplicate", "duplicate", "valid"]);
    expect(r.summary.duplicates).toBe(2);
  });

  it("ignores fully empty rows", () => {
    const r = validateParticipantCSV("name,email\nAli,a@x.com\n,\n\nSara,s@x.com\n");
    expect(r.summary.total).toBe(2);
  });

  it("rejects malformed CSV", () => {
    expect(validateParticipantCSV('name,email\n"Ali,a@x.com\n').fatalError).toMatch(/malformed/i);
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
