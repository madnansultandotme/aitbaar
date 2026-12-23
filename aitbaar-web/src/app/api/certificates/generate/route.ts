import { z } from "zod";
import { requireParticipant } from "@/lib/auth/participant-session";
import { AppError, toErrorResponse } from "@/lib/errors";
import { enforceRateLimit, RATE_LIMITS } from "@/lib/security/rate-limit";
import { assertSameOrigin } from "@/lib/security/csrf";
import { generateCertificate } from "@/server/services/certificate.service";

const bodySchema = z.object({
  eventId: z.string().min(1).max(60),
  kind: z.enum(["DAY", "COMPLETION"]).optional(),
  dayId: z.string().min(1).max(60).optional(),
});

/**
 * Generate a certificate for the verified participant. `kind` is "DAY" (with `dayId` for a multi-day event)
 * or "COMPLETION". The participant is never taken from the body, and the server decides eligibility.
 */
export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const participant = await requireParticipant();
    const body = bodySchema.safeParse(await req.json().catch(() => null));
    if (!body.success) throw new AppError("INVALID_INPUT", "Invalid request.");
    await enforceRateLimit(RATE_LIMITS.certificateGenerate, participant.id);
    const { certificate, created } = await generateCertificate({
      participantId: participant.id,
      eventId: body.data.eventId,
      kind: body.data.kind,
      dayId: body.data.dayId,
    });
    return Response.json(
      {
        certificateId: certificate.certificateId,
        status: certificate.status,
        kind: certificate.certificateType === "COMPLETION" ? "COMPLETION" : "DAY",
        issuedAt: certificate.issuedAt,
        created,
      },
      { status: created ? 201 : 200 },
    );
  } catch (error) {
    return toErrorResponse(error);
  }
}
