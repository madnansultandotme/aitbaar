import { describe, expect, it } from "vitest";
import { getSiteNav, type SiteNavInput } from "@/components/site/nav-model";
import { getDashboardNav, isNavActive, ROLE_LABEL } from "@/features/dashboard/nav-model";
import { dashboardPathFor } from "@/lib/auth/paths";

const base: SiteNavInput = { dashboardHref: null, hasParticipantSession: false, registrationOpen: true, landing: false };
const labels = (xs: { label: string }[]) => xs.map((x) => x.label);

describe("public header navigation", () => {
  it("anonymous visitors see sign-in and sign-up", () => {
    const { actions } = getSiteNav(base);
    expect(labels(actions)).toEqual(["Sign in", "Create organizer account"]);
    expect(actions.find((a) => a.primary)?.href).toBe("/auth/register");
  });

  it("hides sign-up when registration is closed", () => {
    expect(labels(getSiteNav({ ...base, registrationOpen: false }).actions)).toEqual(["Sign in"]);
  });

  it("signed-in staff get a Dashboard button that points at their own area", () => {
    for (const registrationOpen of [true, false]) {
      expect(getSiteNav({ ...base, dashboardHref: "/organizer", registrationOpen }).actions).toEqual([
        { href: "/organizer", label: "Dashboard", primary: true },
      ]);
    }
    expect(getSiteNav({ ...base, dashboardHref: "/admin" }).actions).toEqual([
      { href: "/admin", label: "Dashboard", primary: true },
    ]);
  });

  it("a verified participant sees 'My certificates'", () => {
    expect(labels(getSiteNav(base).links)).toContain("Get my certificate");
    const { links } = getSiteNav({ ...base, hasParticipantSession: true });
    expect(labels(links)).toContain("My certificates");
    expect(labels(links)).not.toContain("Get my certificate");
  });

  it("a verified participant is not offered organizer sign-up", () => {
    const { actions } = getSiteNav({ ...base, hasParticipantSession: true });
    expect(labels(actions)).toEqual(["Organizer sign in"]);
    expect(actions.some((a) => a.primary)).toBe(false);
  });

  it("the landing page links to its sections; other pages link to the portal and verification", () => {
    expect(getSiteNav({ ...base, landing: true }).links.map((l) => l.href)).toEqual([
      "#how-it-works",
      "#features",
      "#verification",
      "/certificates",
    ]);
    expect(getSiteNav(base).links.map((l) => l.href)).toEqual(["/certificates", "/verify"]);
  });
});

describe("dashboard routing by role", () => {
  it("organizers live at /organizer and the platform admin at /admin", () => {
    expect(dashboardPathFor("HOST")).toBe("/organizer");
    expect(dashboardPathFor("ADMIN")).toBe("/admin");
  });
});

describe("dashboard sidebars", () => {
  it("organizers get their own area only", () => {
    const hrefs = getDashboardNav("HOST").map((i) => i.href);
    expect(hrefs).toEqual([
      "/organizer",
      "/organizer/events",
      "/organizer/templates",
      "/organizer/certificates",
      "/organizer/profile",
      "/organizer/security",
    ]);
    expect(hrefs.every((h) => h.startsWith("/organizer"))).toBe(true);
  });

  it("the platform admin gets the oversight area only", () => {
    const hrefs = getDashboardNav("ADMIN").map((i) => i.href);
    expect(hrefs).toEqual(["/admin", "/admin/organizers", "/admin/events", "/admin/certificates", "/admin/audit-logs", "/admin/security"]);
    expect(hrefs.every((h) => h.startsWith("/admin"))).toBe(true);
  });

  it("labels roles for display", () => {
    expect(ROLE_LABEL).toEqual({ ADMIN: "Platform admin", HOST: "Organizer" });
  });

  it("marks exactly one entry active for any page inside an area", () => {
    expect(isNavActive("/organizer", "/organizer")).toBe(true);
    expect(isNavActive("/organizer", "/organizer/events")).toBe(false);
    expect(isNavActive("/admin", "/admin/events")).toBe(false);
    expect(isNavActive("/organizer/events", "/organizer/events/abc/attendance")).toBe(true);
    expect(isNavActive("/organizer/events", "/organizer/events-archive")).toBe(false);
    expect(isNavActive("/admin/events", "/organizer/events")).toBe(false);

    const organizerPages = ["/organizer", "/organizer/events/abc/settings", "/organizer/templates/new", "/organizer/profile"];
    for (const path of organizerPages) {
      expect(getDashboardNav("HOST").filter((i) => isNavActive(i.href, path)), path).toHaveLength(1);
    }
    const adminPages = ["/admin", "/admin/organizers/u1", "/admin/events/e1", "/admin/certificates", "/admin/audit-logs"];
    for (const path of adminPages) {
      expect(getDashboardNav("ADMIN").filter((i) => isNavActive(i.href, path)), path).toHaveLength(1);
    }
  });
});
