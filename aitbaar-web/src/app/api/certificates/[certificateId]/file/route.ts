import { getCurrentUser } from "@/lib/auth/authorization";
import { assertEventAccess } from "@/lib/auth/access";
import { getCurrentParticipant } from "@/lib/auth/participant-session";
import { AppError, toErrorResponse } from "@/lib/errors";
import { getCertificate, getCertificateFile } from "@/server/services/certificate.service";

/** Download a certificate PDF. Allowed for the owning (verified) participant or staff with event access. */
export async function GET(_req: Request, ctx: { params: Promise<{ certificateId: string }> }) {
  try {
    const { certificateId } = await ctx.params;
    const cert = await getCertificate(certificateId);
    if (!cert) throw new AppError("CERTIFICATE_NOT_FOUND", "Certificate not found.");

    const participant = await getCurrentParticipant();
    let allowed = participant?.id === cert.participantId;
    if (!allowed) {
      const user = await getCurrentUser();
      if (user) {
        try {
          await assertEventAccess(user, cert.eventId);
          allowed = true;
        } catch {
          allowed = false;
        }
      }
    }
    // Same response as "missing" so ids cannot be probed.
    if (!allowed) throw new AppError("CERTIFICATE_NOT_FOUND", "Certificate not found.");

    const { body } = await getCertificateFile(certificateId);
    return new Response(Buffer.from(body), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${cert.certificateId}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
