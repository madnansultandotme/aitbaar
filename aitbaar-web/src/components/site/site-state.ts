import { cache } from "react";
import { cookies, headers } from "next/headers";
import { getSessionCookie } from "better-auth/cookies";
import { getCurrentUser, type AuthUser } from "@/lib/auth/authorization";
import { registrationOpen } from "@/lib/auth/registration";
import { dashboardPathFor } from "@/lib/auth/paths";
import { PARTICIPANT_COOKIE } from "@/server/services/participant-access.service";

export interface SiteState {
  user: AuthUser | null;
  /** Where the signed-in user's dashboard lives, or null when signed out. */
  dashboardHref: string | null;
  hasParticipantSession: boolean;
  registrationOpen: boolean;
}

/**
 * Who is looking at a public page. The database is only consulted when a staff session cookie is
 * present, so anonymous visitors (for example people scanning an attendance QR code) cost nothing.
 * The participant flag only changes a link label, so cookie presence is enough; real checks happen
 * on the pages and actions that use the participant session.
 */
export const getSiteState = cache(async (): Promise<SiteState> => {
  const hasStaffCookie = Boolean(getSessionCookie(await headers()));
  let user: AuthUser | null = null;
  if (hasStaffCookie) {
    try {
      user = await getCurrentUser();
    } catch (error) {
      console.error("[site-state] could not resolve session", error);
    }
  }
  return {
    user,
    dashboardHref: user ? dashboardPathFor(user.role) : null,
    hasParticipantSession: Boolean((await cookies()).get(PARTICIPANT_COOKIE)?.value),
    registrationOpen: registrationOpen(),
  };
});
