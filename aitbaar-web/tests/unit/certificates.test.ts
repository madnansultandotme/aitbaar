import { describe, expect, it } from "vitest";
import { formatCertificateId, isCertificateIdFormat } from "@/lib/certificates/id";
import { resolveFontSize } from "@/lib/certificates/fit";
import { defaultTemplateConfig, validateTemplateConfig } from "@/lib/certificates/template-config";
import { assertTransition, canTransition } from "@/features/events/state";
import { generateToken, generateOtp, generateReadableCode } from "@/lib/security/tokens";
import { currentLiveCode, isLiveCodeValid, LIVE_CODE_PATTERN } from "@/lib/security/checkin-code";
import { AppError } from "@/lib/errors";

describe("certificate id", () => {
  it("formats and validates", () => {
    const id = formatCertificateId("hkd", 2026, 921);
    expect(id).toBe("CERT-HKD-2026-000921");
    expect(isCertificateIdFormat(id)).toBe(true);
    expect(isCertificateIdFormat("nope")).toBe(false);
    expect(isCertificateIdFormat("cert-hkd-2026-000921")).toBe(false);
  });
  it("rejects invalid sequences", () => {
    expect(() => formatCertificateId("HKD", 2026, 0)).toThrow();
  });
  it("adds a random check part so ids cannot be listed by counting (F-04)", () => {
    const id = formatCertificateId("hkd", 2026, 921, "7Q4K9M");
    expect(id).toBe("CERT-HKD-2026-000921-7Q4K9M");
    expect(isCertificateIdFormat(id)).toBe(true);
    expect(() => formatCertificateId("HKD", 2026, 1, "abc")).toThrow();
    // Older certificates without the check part still verify.
    expect(isCertificateIdFormat("CERT-HKD-2026-000921")).toBe(true);
    expect(isCertificateIdFormat("CERT-HKD-2026-000921-7Q4")).toBe(false);
  });
  it("generates unambiguous readable codes", () => {
    const codes = Array.from({ length: 200 }, () => generateReadableCode(6));
    for (const c of codes) expect(c).toMatch(/^[2-9A-HJKMNP-Z]{6}$/);
    expect(new Set(codes).size).toBeGreaterThan(190);
  });
});

describe("live check-in codes (F-05)", () => {
  it("accept the current and recent minutes only, and only for their own link", () => {
    const now = Date.UTC(2026, 11, 20, 10, 0, 30);
    const { code } = currentLiveCode("tokenAAAAAAA", now);
    expect(code).toMatch(LIVE_CODE_PATTERN);
    expect(isLiveCodeValid("tokenAAAAAAA", code, now)).toBe(true);
    expect(isLiveCodeValid("tokenAAAAAAA", code, now + 3 * 60_000)).toBe(true);
    expect(isLiveCodeValid("tokenAAAAAAA", code, now + 5 * 60_000)).toBe(false);
    expect(isLiveCodeValid("tokenBBBBBBB", code, now)).toBe(false);
    expect(isLiveCodeValid("tokenAAAAAAA", null, now)).toBe(false);
    expect(isLiveCodeValid("tokenAAAAAAA", "../etc/pas", now)).toBe(false);
  });
});

describe("event state transitions", () => {
  it("allows the intended workflow", () => {
    expect(canTransition("DRAFT", "PUBLISHED")).toBe(true);
    expect(canTransition("PUBLISHED", "ATTENDANCE_OPEN")).toBe(true);
    expect(canTransition("ATTENDANCE_OPEN", "ATTENDANCE_CLOSED")).toBe(true);
    expect(canTransition("ATTENDANCE_CLOSED", "COMPLETED")).toBe(true);
  });
  it("blocks arbitrary jumps", () => {
    expect(canTransition("DRAFT", "ATTENDANCE_OPEN")).toBe(false);
    expect(canTransition("DRAFT", "COMPLETED")).toBe(false);
    expect(canTransition("COMPLETED", "ATTENDANCE_OPEN")).toBe(false);
    expect(canTransition("ATTENDANCE_OPEN", "COMPLETED")).toBe(false);
    expect(() => assertTransition("DRAFT", "COMPLETED")).toThrow(AppError);
  });
});

describe("template configuration", () => {
  const cfg = () => defaultTemplateConfig(2000, 1400);
  it("accepts the default config", () => {
    expect(validateTemplateConfig(cfg(), 2000, 1400).ok).toBe(true);
  });
  it("requires a participant name field", () => {
    const c = cfg();
    c.fields = [];
    expect(validateTemplateConfig(c, 2000, 1400).ok).toBe(false);
  });
  it("rejects fields outside the image", () => {
    const c = cfg();
    c.fields[0].x = 1900;
    const r = validateTemplateConfig(c, 2000, 1400);
    expect(r.ok).toBe(false);
  });
  it("rejects min font size above max", () => {
    const c = cfg();
    c.fields[0].minFontSize = 90;
    c.fields[0].maxFontSize = 40;
    expect(validateTemplateConfig(c, 2000, 1400).ok).toBe(false);
  });
  it("rejects malformed colours and unknown fonts", () => {
    const c = cfg() as unknown as { fields: Record<string, unknown>[] };
    c.fields[0].color = "red";
    expect(validateTemplateConfig(c, 2000, 1400).ok).toBe(false);
    c.fields[0].color = "#000000";
    c.fields[0].fontFamily = "Comic Sans";
    expect(validateTemplateConfig(c, 2000, 1400).ok).toBe(false);
  });
});

describe("auto-fit", () => {
  // 0.5 em per character is a stand-in for real font metrics.
  const measure = (t: string, size: number) => Array.from(t).length * size * 0.6;
  const box = { width: 900, height: 140, letterSpacing: 0, fontSize: 72, autoFit: true, minFontSize: 24, maxFontSize: 72 };

  it("keeps short names at the maximum size", () => {
    expect(resolveFontSize("Ali Khan", box, measure)).toBe(72);
  });
  it("shrinks long names to fit and respects the minimum", () => {
    const size = resolveFontSize("Abdul Rehman Bin Muhammad", box, measure);
    expect(size).toBeLessThan(72);
    expect(size).toBeGreaterThanOrEqual(24);
    expect(Array.from("Abdul Rehman Bin Muhammad").length * size * 0.6).toBeLessThanOrEqual(900);
    expect(resolveFontSize("x".repeat(500), box, measure)).toBe(24);
  });
  it("uses the configured size when auto-fit is off", () => {
    expect(resolveFontSize("x".repeat(500), { ...box, autoFit: false, fontSize: 40 }, measure)).toBe(40);
  });
});

describe("tokens", () => {
  it("generates unique url-safe tokens", () => {
    const set = new Set(Array.from({ length: 500 }, () => generateToken(10)));
    expect(set.size).toBe(500);
    for (const t of set) expect(t).toMatch(/^[A-Za-z0-9]{10}$/);
  });
  it("generates 6-digit codes", () => {
    for (let i = 0; i < 50; i++) expect(generateOtp()).toMatch(/^\d{6}$/);
  });
});
