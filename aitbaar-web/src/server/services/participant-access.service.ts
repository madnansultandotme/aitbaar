import { db } from "@/lib/db/client";
import { AppError } from "@/lib/errors";
import { sendEmail } from "@/lib/email";
import { consumeRateLimit, enforceRateLimit, RATE_LIMITS } from "@/lib/security/rate-limit";
import { generateOtp, generateToken, safeEqualHex, secretPepper, sha256 } from "@/lib/security/tokens";
import { emailSchema } from "@/lib/validation/email";
import { ACTIVE_STATUSES } from "@/lib/registration/state";
import { runTask, type Defer } from "@/lib/defer";
import { writeAudit } from "./audit.service";

const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
/** Codes that stay valid at the same time, so a stranger requesting codes for someone does not void theirs. */
const OTP_ACTIVE_CODES = 3;
export const PARTICIPANT_SESSION_TTL_MS = 60 * 60 * 1000;
export const PARTICIPANT_COOKIE = "aitbaar_participant";

const hashCode = (email: string, code: string) => sha256(`${secretPepper()}:${email}:${code}`);
const hashSession = (token: string) => sha256(`${secretPepper()}:session:${token}`);

function parseEmail(raw: string): string {
  const parsed = emailSchema.safeParse(raw);
  if (!parsed.success) throw new AppError("INVALID_INPUT", "Enter a valid email address.");
  return parsed.data;
}

/** Find participants with an active registration or an attendance record. */
async function findParticipantForPortal(email: string) {
  return db.participant.findFirst({
    where: {
      email,
      OR: [
        { registrations: { some: { status: { in: ACTIVE_STATUSES } } } },
        { attendances: { some: {} } },
      ],
    },
    select: { id: true },
  });
}

/** Store and email a code only while the participant still has event activity. */
async function issueCode(email: string, participantId: string) {
  const participant = await db.participant.findFirst({
    where: {
      id: participantId,
      email,
      OR: [
        { registrations: { some: { status: { in: ACTIVE_STATUSES } } } },
        { attendances: { some: {} } },
      ],
    },
    select: { id: true },
  });
  if (!participant) return;
  const code = generateOtp();
  await db.participantAccess.create({
    data: { email, codeHash: hashCode(email, code), expiresAt: new Date(Date.now() + OTP_TTL_MS) },
  });
  // Keep the newest few unused codes; older ones are dropped.
  const stale = await db.participantAccess.findMany({
    where: { email, verifiedAt: null },
    orderBy: { createdAt: "desc" },
    skip: OTP_ACTIVE_CODES,
    select: { id: true },
  });
  if (stale.length > 0) await db.participantAccess.deleteMany({ where: { id: { in: stale.map((s) => s.id) } } });
  await sendEmail({
    to: email,
    subject: "Your Aitbaar verification code",
    text: `Your verification code is ${code}. It expires in 10 minutes.\n\nIf you did not request it, ignore this email.`,
  });
}

/**
 * Step 1: verify event participation, then email a one-time code. Eligibility is returned so the UI does not
 * ask an unregistered visitor for a code that was never sent. Requests are rate-limited by IP and email.
 */
export async function requestParticipantOtp(emailInput: string, ctx: { ip: string; defer?: Defer }) {
  const email = parseEmail(emailInput);
  await enforceRateLimit(RATE_LIMITS.otpRequest, ctx.ip);
  const perEmail = await consumeRateLimit(RATE_LIMITS.otpRequestEmail, `email:${email}`);
  if (!perEmail.allowed) return { eligible: false as const, reason: "RATE_LIMITED" as const };

  const participant = await findParticipantForPortal(email);
  if (!participant) return { eligible: false as const, reason: "NO_EVENT_ACTIVITY" as const };

  await runTask(ctx.defer, () => issueCode(email, participant.id));
  return { eligible: true as const };
}

/** Step 2: exchange the code for a short-lived participant session token. */
export async function verifyParticipantOtp(emailInput: string, codeInput: string, ctx: { ip: string }) {
  const email = parseEmail(emailInput);
  await enforceRateLimit(RATE_LIMITS.otpVerify, ctx.ip);
  await enforceRateLimit(RATE_LIMITS.otpVerify, `email:${email}`);
  const code = codeInput.replace(/\s+/g, "");
  const invalid = new AppError("IDENTITY_NOT_VERIFIED", "That code is invalid or has expired.");
  if (!/^\d{6}$/.test(code)) throw invalid;

  const candidates = await db.participantAccess.findMany({
    where: { email, verifiedAt: null, expiresAt: { gt: new Date() }, attempts: { lt: OTP_MAX_ATTEMPTS } },
    orderBy: { createdAt: "desc" },
    take: OTP_ACTIVE_CODES,
  });
  if (candidates.length === 0) throw invalid;
  // Count the attempt against every live code first, so parallel guesses cannot exceed the limit.
  await db.participantAccess.updateMany({
    where: { id: { in: candidates.map((c) => c.id) }, attempts: { lt: OTP_MAX_ATTEMPTS }, verifiedAt: null },
    data: { attempts: { increment: 1 } },
  });
  const hash = hashCode(email, code);
  const match = candidates.find((c) => safeEqualHex(c.codeHash, hash));
  if (!match) throw invalid;

  const token = generateToken(40);
  const claimed = await db.participantAccess.updateMany({
    where: { id: match.id, verifiedAt: null, attempts: { lte: OTP_MAX_ATTEMPTS } },
    data: {
      verifiedAt: new Date(),
      sessionTokenHash: hashSession(token),
      sessionExpiresAt: new Date(Date.now() + PARTICIPANT_SESSION_TTL_MS),
    },
  });
  if (claimed.count === 0) throw invalid; // code already consumed
  // The other codes for this email are no longer needed.
  await db.participantAccess.deleteMany({ where: { email, verifiedAt: null } });

  const participant = await db.participant.findUnique({ where: { email }, select: { id: true } });
  await writeAudit({
    userId: null,
    action: "PARTICIPANT_VERIFIED",
    entityType: "Participant",
    entityId: participant?.id ?? "unknown",
    metadata: { ip: ctx.ip },
  });
  return { token, maxAgeSeconds: PARTICIPANT_SESSION_TTL_MS / 1000 };
}

export async function getParticipantFromToken(token: string | undefined) {
  if (!token || token.length < 20) return null;
  const access = await db.participantAccess.findUnique({ where: { sessionTokenHash: hashSession(token) } });
  if (!access?.sessionExpiresAt || access.sessionExpiresAt < new Date()) return null;
  const participant = await db.participant.findUnique({
    where: { email: access.email },
    select: { id: true, name: true, email: true },
  });
  return participant;
}

/**
 * The guest identity linked to a member account: the Participant with the account's email, but only when the
 * email is verified and the account is an active member (not the admin, not suspended, not deleted).
 * Without the verification check, signing up with someone else's email would show their certificates.
 */
export async function getParticipantForAccount(userId: string) {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { email: true, emailVerified: true, role: true, suspendedAt: true, deletedAt: true, anonymizedAt: true },
  });
  if (!user || !user.emailVerified || user.role !== "HOST" || user.suspendedAt || user.deletedAt || user.anonymizedAt) return null;
  return db.participant.findUnique({
    where: { email: user.email.trim().toLowerCase() },
    select: { id: true, name: true, email: true },
  });
}

export async function endParticipantSession(token: string | undefined) {
  if (!token) return;
  await db.participantAccess.deleteMany({ where: { sessionTokenHash: hashSession(token) } });
}
