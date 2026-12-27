import { cookies, headers } from "next/headers";
import { auth } from "@/lib/auth/auth";
import { AppError } from "@/lib/errors";
import { getParticipantFromToken, getParticipantForAccount, PARTICIPANT_COOKIE } from "@/server/services/participant-access.service";

/**
 * The guest identity of whoever is browsing: first a verified guest session (the email-code cookie), then a
 * signed-in member whose email is verified. Either way only the guest records of an email the person has
 * proved they control are returned.
 */
export async function getCurrentParticipant() {
  const store = await cookies();
  const fromCookie = await getParticipantFromToken(store.get(PARTICIPANT_COOKIE)?.value);
  if (fromCookie) return fromCookie;
  const session = await auth.api.getSession({ headers: await headers() }).catch(() => null);
  return session ? getParticipantForAccount(session.user.id) : null;
}

export async function requireParticipant() {
  const participant = await getCurrentParticipant();
  if (!participant) {
    throw new AppError("IDENTITY_NOT_VERIFIED", "Please verify your email to continue.");
  }
  return participant;
}
