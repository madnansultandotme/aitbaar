import type { Role } from "@/generated/prisma/client";

export type NavIcon = "dashboard" | "events" | "templates" | "certificates" | "organizers" | "audit" | "public" | "security";

export interface DashboardNavItem {
  href: string;
  label: string;
  icon: NavIcon;
}

/** Organizer dashboard (/organizer). */
const ORGANIZER_ITEMS: DashboardNavItem[] = [
  { href: "/organizer", label: "Dashboard", icon: "dashboard" },
  { href: "/organizer/events", label: "Events", icon: "events" },
  { href: "/organizer/templates", label: "Templates", icon: "templates" },
  { href: "/organizer/certificates", label: "Certificates", icon: "certificates" },
  { href: "/organizer/profile", label: "Public page", icon: "public" },
  { href: "/organizer/security", label: "Security", icon: "security" },
];

/** Platform admin area (/admin): oversight of the whole platform. */
const ADMIN_ITEMS: DashboardNavItem[] = [
  { href: "/admin", label: "Overview", icon: "dashboard" },
  { href: "/admin/organizers", label: "Organizers", icon: "organizers" },
  { href: "/admin/events", label: "Events", icon: "events" },
  { href: "/admin/certificates", label: "Certificates", icon: "certificates" },
  { href: "/admin/audit-logs", label: "Audit logs", icon: "audit" },
  { href: "/admin/security", label: "Security", icon: "security" },
];

/** Sidebar entries for a role. Each role only ever sees its own area. */
export function getDashboardNav(role: Role): DashboardNavItem[] {
  return role === "ADMIN" ? ADMIN_ITEMS : ORGANIZER_ITEMS;
}

/** The two dashboard home pages match exactly; every other entry matches its whole subtree. */
const ROOTS = new Set(["/admin", "/organizer"]);

export function isNavActive(href: string, pathname: string): boolean {
  return ROOTS.has(href) ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}

export const ROLE_LABEL: Record<Role, string> = { ADMIN: "Platform admin", HOST: "Organizer" };
