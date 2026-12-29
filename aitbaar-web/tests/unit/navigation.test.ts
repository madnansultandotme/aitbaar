import { describe, expect, it } from "vitest";
import { getSiteNav, type SiteNavInput } from "@/components/site/nav-model";
import { getAreaSwitch, getDashboardNav, isNavActive, ROLE_LABEL } from "@/features/dashboard/nav-model";
import { dashboardPathFor } from "@/lib/auth/paths";

const base: SiteNavInput = { dashboardHref: null, hasParticipantSession: false, registrationOpen: true, landing: false };
const labels = (xs: { label: string }[]) => xs.map((x) => x.label);

describe("public header navigation", () => {
  it("anonymous visitors see sign-in and sign-up", () => {
    const { actions } = getSiteNav(base);
    expect(labels(actions)).toEqual(["Sign in", "Create account"]);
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

  it("highlights event discovery and keeps core platform links available", () => {
    expect(getSiteNav({ ...base, landing: true }).links.map((l) => l.href)).toEqual([
      "#upcoming-events",
      "#how-it-works",
      "#verification",
      "/leaderboard",
      "/certificates",
    ]);
    expect(getSiteNav(base).links.map((l) => l.href)).toEqual([
      "/events",
      "/leaderboard",
      "/certificates",
      "/verify",
    ]);
  });
});

describe("dashboard routing by role", () => {
  it("members resolve their intent through /dashboard, the platform admin goes to /admin", () => {
    expect(dashboardPathFor("HOST")).toBe("/dashboard");
    expect(dashboardPathFor("ADMIN")).toBe("/admin");
  });
});

describe("dashboard sidebars", () => {
  it("only shows Attending or Hosting when the member has matching activity", () => {
    expect(getAreaSwitch("HOST", "attending")).toEqual([]);
    expect(getAreaSwitch("HOST", "attending", { attending: true, hosting: false })).toEqual([
      { href: "/me", label: "Attending", active: true },
    ]);
    expect(getAreaSwitch("HOST", "hosting", { attending: false, hosting: true })).toEqual([
      { href: "/organizer", label: "Hosting", active: true },
    ]);
    expect(getAreaSwitch("HOST", "attending", { attending: true, hosting: true })).toEqual([
      { href: "/me", label: "Attending", active: true },
      { href: "/organizer", label: "Hosting", active: false },
    ]);
    expect(getAreaSwitch("ADMIN", "admin", { attending: true, hosting: true })).toEqual([]);
  });
  it("members see Attending and Hosting areas", () => {
    const attendingHrefs = getDashboardNav("attending").map((i) => i.href);
    expect(attendingHrefs).toEqual(["/me", "/me/certificates"]);

    const hostingHrefs = getDashboardNav("hosting").map((i) => i.href);
    expect(hostingHrefs).toEqual([
      "/organizer",
      "/organizer/events",
      "/organizer/templates",
      "/organizer/certificates",
      "/organizer/profile",
    ]);
    expect(hostingHrefs.every((h) => h.startsWith("/organizer"))).toBe(true);
  });

  it("the platform admin gets the oversight area only", () => {
    const hrefs = getDashboardNav("admin").map((i) => i.href);
    expect(hrefs).toEqual(["/admin", "/admin/organizers", "/admin/events", "/admin/certificates", "/admin/audit-logs", "/admin/settings"]);
    expect(hrefs.every((h) => h.startsWith("/admin"))).toBe(true);
  });

  it("labels roles for display", () => {
    expect(ROLE_LABEL("ADMIN")).toBe("Platform admin");
    expect(ROLE_LABEL("HOST")).toBe("Member");
  });

  it("marks exactly one entry active for any page inside an area", () => {
    expect(isNavActive("/organizer", "/organizer")).toBe(true);
    expect(isNavActive("/organizer", "/organizer/events")).toBe(false);
    expect(isNavActive("/admin", "/admin/events")).toBe(false);
    expect(isNavActive("/organizer/events", "/organizer/events/abc/attendance")).toBe(true);
    expect(isNavActive("/organizer/events", "/organizer/events-archive")).toBe(false);
    expect(isNavActive("/admin/events", "/organizer/events")).toBe(false);

    const hostingPages = ["/organizer", "/organizer/events/abc/settings", "/organizer/templates/new", "/organizer/profile"];
    for (const path of hostingPages) {
      expect(getDashboardNav("hosting").filter((i) => isNavActive(i.href, path)), path).toHaveLength(1);
    }
    const adminPages = ["/admin", "/admin/organizers/u1", "/admin/events/e1", "/admin/certificates", "/admin/audit-logs"];
    for (const path of adminPages) {
      expect(getDashboardNav("admin").filter((i) => isNavActive(i.href, path)), path).toHaveLength(1);
    }
  });
});
