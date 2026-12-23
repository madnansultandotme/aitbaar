import { z } from "zod";
import { requireParticipant } from "@/lib/auth/participant-session";
import { AppError, toErrorResponse } from "@/lib/errors";
import { assertSameOrigin } from "@/lib/security/csrf";
import { checkCertificateEligibility, getEligibleEvents } from "@/server/services/certificate.service";

const bodySchema = z.object({
  eventId: z.string().min(1).max(60).optional(),
  kind: z.enum(["DAY", "COMPLETION"]).optional(),
  dayId: z.string().min(1).max(60).optional(),
});

/**
 * The participant always comes from the verified session, never from the request body.
 * With an eventId it answers "can I get this certificate?"; without one it lists the participant's events.
 */
export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const participant = await requireParticipant();
    const body = bodySchema.safeParse(await req.json().catch(() => ({})));
    if (!body.success) throw new AppError("INVALID_INPUT", "Invalid request.");
    if (body.data.eventId) {
      const result = await checkCertificateEligibility({
        participantId: participant.id,
        eventId: body.data.eventId,
        kind: body.data.kind,
        dayId: body.data.dayId,
      });
      return Response.json({ eligible: result.eligible });
    }
    return Response.json({ events: await getEligibleEvents(participant.id) });
  } catch (error) {
    return toErrorResponse(error);
  }
}
