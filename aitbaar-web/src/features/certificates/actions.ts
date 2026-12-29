"use server";

import { cookies, headers } from "next/headers";
import { after } from "next/server";
import { formAction, str, type FormState } from "@/features/form-state";
import { AppError } from "@/lib/errors";
import { enforceRateLimit, RATE_LIMITS, ipFromHeaders } from "@/lib/security/rate-limit";
import { requireParticipant } from "@/lib/auth/participant-session";
import {
  endParticipantSession,
  PARTICIPANT_COOKIE,
  requestParticipantOtp,
  verifyParticipantOtp,
} from "@/server/services/participant-access.service";
import { generateCertificate } from "@/server/services/certificate.service";
import { markAttendance } from "@/server/services/attendance.service";
import { setParticipantLeaderboardPreference } from "@/server/services/reputation.service";

const ip = async () => ipFromHeaders(await headers());

export async function requestOtpAction(_prev: FormState | null, fd: FormData): Promise<FormState> {
  return formAction(async () => {
    // `after` makes known and unknown emails take the same time (no timing side channel).
    const result = await requestParticipantOtp(str(fd, "email"), { ip: await ip(), defer: after });
    if (!result.eligible) {
      const message = result.reason === "RATE_LIMITED"
        ? "Too many verification codes were requested for this email. Please wait a little before trying again."
        : "We couldn’t find an active event registration or attendance record for this email. Check the address, or register for an event first.";
      throw new AppError("IDENTITY_NOT_VERIFIED", message);
    }
    return {
      ok: true,
      message: "A 6-digit verification code has been sent to this email.",
    };
  });
}

export async function verifyOtpAction(_prev: FormState | null, fd: FormData): Promise<FormState> {
  return formAction(async () => {
    const { token, maxAgeSeconds } = await verifyParticipantOtp(str(fd, "email"), str(fd, "code"), { ip: await ip() });
    (await cookies()).set(PARTICIPANT_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: maxAgeSeconds,
    });
    return { ok: true };
  });
}

export async function updateLeaderboardPreferenceAction(_prev: FormState | null, fd: FormData): Promise<FormState> {
  return formAction(async () => {
    const participant = await requireParticipant();
    await setParticipantLeaderboardPreference(participant.id, {
      enabled: fd.get("enabled") === "on",
      displayName: str(fd, "displayName"),
    });
    return { ok: true, message: fd.get("enabled") === "on" ? "Your public leaderboard profile is saved." : "Your leaderboard profile is now private." };
  });
}

export async function participantSignOutAction(): Promise<void> {
  const store = await cookies();
  await endParticipantSession(store.get(PARTICIPANT_COOKIE)?.value);
  store.delete(PARTICIPANT_COOKIE);
}

/**
 * The participant is taken from the verified session, never from the request body.
 * `kind` is a day certificate (with its day) or the completion certificate; the server decides eligibility.
 */
export async function generateCertificateAction(eventId: string, kind: "DAY" | "COMPLETION" = "DAY", dayId?: string): Promise<FormState> {
  return formAction(async () => {
    const participant = await requireParticipant();
    if (kind !== "DAY" && kind !== "COMPLETION") throw new AppError("INVALID_INPUT", "Invalid request.");
    await enforceRateLimit(RATE_LIMITS.certificateGenerate, participant.id);
    const { certificate, created } = await generateCertificate({ participantId: participant.id, eventId, kind, dayId });
    return {
      ok: true,
      message: created ? "Your certificate is ready." : "You already have a certificate for this event.",
      data: { certificateId: certificate.certificateId },
    };
  });
}

export async function markAttendanceAction(
  token: string,
  liveCode: string | null,
  _prev: FormState | null,
  fd: FormData,
): Promise<FormState> {
  return formAction(async () => {
    const email = str(fd, "email");
    if (!email.trim()) throw new AppError("INVALID_INPUT", "Enter your registered email.");
    const { eventName, dayNumber, totalDays, dayLabel } = await markAttendance(token, email, { ip: await ip(), liveCode });
    return { ok: true, message: "Attendance marked successfully.", data: { eventName, dayNumber, totalDays, dayLabel } };
  });
}
