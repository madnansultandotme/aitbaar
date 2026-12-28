import type { Role } from "@/generated/prisma/client";

export type NavIcon =
  | "home"
  | "dashboard"
  | "events"
  | "templates"
  | "certificates"
  | "organizers"
  | "audit"
  | "public"
  | "security"
  | "settings";

export interface DashboardNavItem {
  href: string;
  label: string;
  icon: NavIcon;
}

/**
 * The signed-in areas. Members (role HOST) switch between Attending and Hosting, like Luma;
 * the platform admin only ever sees the admin area.
 */
export type DashboardArea = "attending" | "hosting" | "admin";

export interface DashboardAvailability {
  /** The member has created at least one event. */
  hosting: boolean;
  /** The member has at least one PRESENT attendance record. */
  attending: boolean;
}

/** Attending (/me): the events you registered for and your certificates. */
const ATTENDING_ITEMS: DashboardNavItem[] = [
  { href: "/me", label: "Home", icon: "home" },
  { href: "/me/certificates", label: "Certificates", icon: "certificates" },
];

/** Hosting (/organizer): the events you organize. */
const HOSTING_ITEMS: DashboardNavItem[] = [
  { href: "/organizer", label: "Dashboard", icon: "dashboard" },
  { href: "/organizer/events", label: "Events", icon: "events" },
  { href: "/organizer/templates", label: "Templates", icon: "templates" },
  { href: "/organizer/certificates", label: "Certificates", icon: "certificates" },
  { href: "/organizer/profile", label: "Public page", icon: "public" },
];

/** Platform admin area (/admin): oversight of the whole platform. */
const ADMIN_ITEMS: DashboardNavItem[] = [
  { href: "/admin", label: "Overview", icon: "dashboard" },
  { href: "/admin/organizers", label: "Members", icon: "organizers" },
  { href: "/admin/events", label: "Events", icon: "events" },
  { href: "/admin/certificates", label: "Certificates", icon: "certificates" },
  { href: "/admin/audit-logs", label: "Audit logs", icon: "audit" },
  { href: "/admin/settings", label: "Settings", icon: "settings" },
];

/** Sidebar entries for an area. */
export function getDashboardNav(area: DashboardArea): DashboardNavItem[] {
  if (area === "admin") return ADMIN_ITEMS;
  return area === "hosting" ? HOSTING_ITEMS : ATTENDING_ITEMS;
}


/** The Attending/Hosting switch only includes areas backed by real event activity. */
export function getAreaSwitch(
  role: Role,
  current: DashboardArea,
  availability: DashboardAvailability = { attending: false, hosting: false },
): { href: string; label: string; active: boolean }[] {
  if (role === "ADMIN") return [];
  const options: { href: string; label: string; active: boolean }[] = [];
  if (availability.attending) options.push({ href: "/me", label: "Attending", active: current === "attending" });
  if (availability.hosting) options.push({ href: "/organizer", label: "Hosting", active: current === "hosting" });
  return options;
}

/** Where a member's settings live. */
export function settingsPathFor(role: Role): "/admin/settings" | "/settings" {
  return role === "ADMIN" ? "/admin/settings" : "/settings";
}

/** The dashboard home pages match exactly; every other entry matches its whole subtree. */
const ROOTS = new Set(["/admin", "/organizer", "/me"]);

export function isNavActive(href: string, pathname: string): boolean {
  return ROOTS.has(href) ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}

export function ROLE_LABEL(role: Role): string {
  return role === "ADMIN" ? "Platform admin" : "Member";
}
