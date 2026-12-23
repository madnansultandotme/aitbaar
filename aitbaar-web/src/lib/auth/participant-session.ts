import { cookies } from "next/headers";
import { AppError } from "@/lib/errors";
import { getParticipantFromToken, PARTICIPANT_COOKIE } from "@/server/services/participant-access.service";

export async function getCurrentParticipant() {
  const store = await cookies();
  return getParticipantFromToken(store.get(PARTICIPANT_COOKIE)?.value);
}

export async function requireParticipant() {
  const participant = await getCurrentParticipant();
  if (!participant) {
    throw new AppError("IDENTITY_NOT_VERIFIED", "Please verify your email to continue.");
  }
  return participant;
}
