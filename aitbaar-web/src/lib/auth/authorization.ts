import { cache } from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth/auth";
import { db } from "@/lib/db/client";
import { AppError } from "@/lib/errors";
import { assertAdmin, assertEventAccess, type Actor } from "./access";
import { dashboardPathFor } from "./paths";

export type AuthUser = Actor;

/** Current signed-in staff user (ADMIN or HOST), or null. Deduplicated per request. */
export const getCurrentUser = cache(async (): Promise<AuthUser | null> => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  // Role and suspension are always read from the database, never from client-controllable data.
  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, email: true, role: true, suspendedAt: true, twoFactorEnabled: true },
  });
  if (!user || user.suspendedAt) return null;
  return { id: user.id, name: user.name, email: user.email, role: user.role, twoFactorEnabled: Boolean(user.twoFactorEnabled) };
});

/** The platform admin has write access to every tenant, so their account must have two-factor turned on (F-10). */
export const ADMIN_SECURITY_PATH = "/admin/security";
const adminNeedsTwoFactor = (user: AuthUser) => user.role === "ADMIN" && !user.twoFactorEnabled;

/** Any signed-in staff user (HOST or ADMIN). An admin without two-factor can only set it up. */
export async function requireHost(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) throw new AppError("UNAUTHENTICATED", "Please sign in to continue.");
  if (adminNeedsTwoFactor(user)) throw new AppError("FORBIDDEN", "Turn on two-factor authentication before managing the platform.");
  return user;
}

export async function requireAdmin(): Promise<AuthUser> {
  const user = await requireHost();
  assertAdmin(user);
  return user;
}

export async function requireEventAccess(eventId: string): Promise<AuthUser> {
  const user = await requireHost();
  await assertEventAccess(user, eventId);
  return user;
}

export async function requireCertificateAccess(certificateId: string): Promise<AuthUser> {
  const cert = await db.certificate.findUnique({ where: { certificateId }, select: { eventId: true } });
  if (!cert) throw new AppError("CERTIFICATE_NOT_FOUND", "Certificate not found.");
  return requireEventAccess(cert.eventId);
}

// ───────── Page helpers (redirect / notFound instead of throwing) ─────────

export async function requirePageUser(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/login");
  return user;
}

/** Platform admin pages (/admin). Organizers are sent to their own dashboard; an admin without two-factor to its setup. */
export async function requirePageAdmin(): Promise<AuthUser> {
  const user = await requirePageAdminSession();
  if (adminNeedsTwoFactor(user)) redirect(ADMIN_SECURITY_PATH);
  return user;
}

/** The admin area frame and the two-factor setup page: an admin, with or without two-factor. */
export async function requirePageAdminSession(): Promise<AuthUser> {
  const user = await requirePageUser();
  if (user.role !== "ADMIN") redirect(dashboardPathFor(user.role));
  return user;
}

/** Organizer pages (/organizer). The platform admin is sent to /admin. */
export async function requirePageOrganizer(): Promise<AuthUser> {
  const user = await requirePageUser();
  if (user.role !== "HOST") redirect(dashboardPathFor(user.role));
  return user;
}

export async function requirePageEventAccess(eventId: string): Promise<AuthUser> {
  const user = await requirePageUser();
  try {
    await assertEventAccess(user, eventId);
  } catch (e) {
    if (e instanceof AppError) notFound();
    throw e;
  }
  return user;
}
