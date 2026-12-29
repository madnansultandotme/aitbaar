import { describe, expect, it } from "vitest";
import { deriveOrganizerSlug, normalizeWebsite, organizerProfileSchema, SLUG_PATTERN } from "@/lib/validation/organizer";
import { PUBLIC_EVENT_STATUSES, publicEventPhase } from "@/lib/public-pages";
import { eventPublicPath, organizerPath } from "@/lib/qr";

describe("public page address", () => {
  it("derives a valid slug from any name", () => {
    expect(deriveOrganizerSlug("Zeppelin Labs")).toBe("zeppelin-labs");
    expect(deriveOrganizerSlug("  ACME Inc.  ")).toBe("acme-inc");
    expect(deriveOrganizerSlug("Éclair & Café")).toMatch(SLUG_PATTERN);
    for (const name of ["", "  ", "!!", "ab", "محمد", "x".repeat(200)]) {
      const slug = deriveOrganizerSlug(name);
      expect(slug, name).toMatch(SLUG_PATTERN);
      expect(slug.length).toBeGreaterThanOrEqual(3);
      expect(slug.length).toBeLessThanOrEqual(40);
    }
  });

  it("builds public paths safely", () => {
    expect(organizerPath("acme")).toBe("/o/acme");
    expect(eventPublicPath("acme", "hack-day-2026")).toBe("/o/acme/hack-day-2026");
    expect(organizerPath("a/b")).toBe("/o/a%2Fb");
  });
});

describe("website links are rendered publicly, so only http(s) is accepted", () => {
  it("accepts and normalises real websites", () => {
    expect(normalizeWebsite("example.com")).toBe("https://example.com/");
    expect(normalizeWebsite("https://example.com/about")).toBe("https://example.com/about");
    expect(normalizeWebsite("http://example.org")).toBe("http://example.org/");
    expect(normalizeWebsite("")).toBeNull();
  });

  it("rejects script and other dangerous schemes", () => {
    for (const bad of [
      "javascript:alert(1)",
      "JaVaScRiPt:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "vbscript:msgbox(1)",
      "file:///etc/passwd",
      "mailto:a@b.co",
      "ftp://example.com",
      "https://user:pass@example.com",
      "https://localhost",
      "not a url",
    ]) {
      expect(normalizeWebsite(bad), bad).toBeNull();
    }
  });
});

describe("profile validation", () => {
  const valid = { displayName: "Zeppelin Labs", slug: "zeppelin-labs", bio: "We run events.", website: "zeppelin.example", location: "Karachi" };

  it("accepts a valid profile and normalises it", () => {
    const r = organizerProfileSchema.parse({ ...valid, slug: " Zeppelin-Labs " });
    expect(r.slug).toBe("zeppelin-labs");
    expect(r.website).toBe("https://zeppelin.example/");
  });

  it("treats empty optional fields as null", () => {
    const r = organizerProfileSchema.parse({ displayName: "Zeppelin", slug: "zeppelin", bio: "", website: "", location: "" });
    expect(r).toMatchObject({ bio: null, website: null, location: null });
  });

  it("rejects bad addresses, names and websites with a readable message", () => {
    const bad = (patch: object) => organizerProfileSchema.safeParse({ ...valid, ...patch });
    for (const slug of ["ab", "Has Space", "under_score", "-start", "end-", "double--hyphen", "x".repeat(41), "a/b", "../etc"]) {
      expect(bad({ slug }).success, slug).toBe(false);
    }
    expect(bad({ displayName: "A" }).success).toBe(false);
    expect(bad({ bio: "x".repeat(601) }).success).toBe(false);
    const js = bad({ website: "javascript:alert(1)" });
    expect(js.success).toBe(false);
    if (!js.success) expect(js.error.issues[0].message).toMatch(/website/i);
  });
});

describe("what is public", () => {
  it("never includes drafts", () => {
    expect(PUBLIC_EVENT_STATUSES).not.toContain("DRAFT");
    expect(PUBLIC_EVENT_STATUSES).toEqual(["PUBLISHED", "ONGOING", "ATTENDANCE_OPEN", "ATTENDANCE_CLOSED", "COMPLETED", "CANCELLED"]);
  });

  it("describes an event's phase for visitors", () => {
    const now = new Date("2026-10-24T12:00:00Z");
    const ev = (date: string, status: "PUBLISHED" | "COMPLETED", attendanceStatus: "OPEN" | "CLOSED" = "CLOSED") => ({
      startDate: new Date(date),
      endDate: new Date(date),
      status,
      attendanceStatus,
    });
    expect(publicEventPhase(ev("2026-10-25", "PUBLISHED"), now)).toBe("UPCOMING");
    expect(publicEventPhase(ev("2026-10-24", "PUBLISHED"), now)).toBe("TODAY");
    expect(publicEventPhase(ev("2026-10-20", "PUBLISHED"), now)).toBe("PAST");
    expect(publicEventPhase(ev("2026-10-20", "COMPLETED"), now)).toBe("COMPLETED");
    expect(publicEventPhase(ev("2026-10-24", "PUBLISHED", "OPEN"), now)).toBe("CHECKIN_OPEN");
    expect(publicEventPhase(ev("2026-10-01", "COMPLETED", "OPEN"), now)).toBe("CHECKIN_OPEN");
  });
});
