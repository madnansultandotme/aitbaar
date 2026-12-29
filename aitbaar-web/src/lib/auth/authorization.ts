import { cache } from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth/auth";
import { db } from "@/lib/db/client";
import { AppError } from "@/lib/errors";
import type { OnboardingIntent } from "@/generated/prisma/client";
import { assertAdmin, assertEventAccess, type Actor } from "./access";
import { ACCOUNT_RESTORE_PATH, dashboardPathFor } from "./paths";

export interface AuthUser extends Actor {
  emailVerified: boolean;
  /** Only ever one of our own /avatars/ URLs (see lib/avatar.ts). */
  image: string | null;
  /** The original email used at signup. Cannot be changed. */
  signupEmail: string | null;
  /** Set while a deleted account is inside its 90-day restore window. Such a user can only restore or sign out. */
  deletedAt: Date | null;
  onboardingIntent: OnboardingIntent | null;
  latitude: number | null;
  longitude: number | null;
  city: string | null;
  neighborhood: string | null;
  locationPrecision: string;
  radiusKm: number;
  interests: string[];
  preferredDays: string[];
}

/**
 * Current signed-in user (member or admin), or null. Deduplicated per request. A deleted account inside its
 * restore window is returned with `deletedAt` set; the require* helpers below keep it out of everything else.
 */
export const getCurrentUser = cache(async (): Promise<AuthUser | null> => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  // Role and account state are always read from the database, never from client-controllable data.
  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      emailVerified: true,
      image: true,
      signupEmail: true,
      role: true,
      suspendedAt: true,
      deletedAt: true,
      onboardingIntent: true,
      latitude: true,
      longitude: true,
      city: true,
      neighborhood: true,
      locationPrecision: true,
      radiusKm: true,
      interests: true,
      preferredDays: true,
      anonymizedAt: true,
      twoFactorEnabled: true,
    },
  });
  if (!user || user.suspendedAt || user.anonymizedAt) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    emailVerified: user.emailVerified,
    image: user.image,
    signupEmail: user.signupEmail,
    role: user.role,
    twoFactorEnabled: Boolean(user.twoFactorEnabled),
    deletedAt: user.deletedAt,
    onboardingIntent: user.onboardingIntent,
    latitude: user.latitude,
    longitude: user.longitude,
    city: user.city,
    neighborhood: user.neighborhood,
    locationPrecision: user.locationPrecision,
    radiusKm: user.radiusKm,
    interests: user.interests,
    preferredDays: user.preferredDays,
  };
});

/** The platform admin has write access to every tenant, so their account must have two-factor turned on (F-10). */
export const ADMIN_SECURITY_PATH = "/admin/settings";
const adminNeedsTwoFactor = (user: AuthUser) => user.role === "ADMIN" && !user.twoFactorEnabled;

/** A signed-in, non-deleted user. Used by actions every account can take (its own settings). */
export async function requireAccount(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) throw new AppError("UNAUTHENTICATED", "Please sign in to continue.");
  if (user.deletedAt) throw new AppError("FORBIDDEN", "This account is scheduled for deletion. Restore it to continue.");
  return user;
}

/** Any signed-in user (member or admin). An admin without two-factor can only set it up. */
export async function requireHost(): Promise<AuthUser> {
  const user = await requireAccount();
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

/** Any signed-in account. A deleted account is sent to the restore page. */
export async function requirePageUser(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/login");
  if (user.deletedAt) redirect(ACCOUNT_RESTORE_PATH);
  return user;
}

/** Platform admin pages (/admin). Members are sent to their own area; an admin without two-factor to its setup. */
export async function requirePageAdmin(): Promise<AuthUser> {
  const user = await requirePageAdminSession();
  if (adminNeedsTwoFactor(user)) redirect(ADMIN_SECURITY_PATH);
  return user;
}

/** The admin area frame and the admin settings page: an admin, with or without two-factor. */
export async function requirePageAdminSession(): Promise<AuthUser> {
  const user = await requirePageUser();
  if (user.role !== "ADMIN") redirect(dashboardPathFor(user.role));
  return user;
}

/** Member pages: Attending (/me), Hosting (/organizer) and /settings. The platform admin is sent to /admin. */
export async function requirePageMember(): Promise<AuthUser> {
  const user = await requirePageUser();
  if (user.role !== "HOST") redirect(dashboardPathFor(user.role));
  if (!user.onboardingIntent) redirect("/onboarding");
  return user;
}

/** Hosting pages (/organizer). Any member can host. */
export const requirePageOrganizer = requirePageMember;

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
