import { requireCertificateAccess } from "@/lib/auth/authorization";
import { AppError, toErrorResponse } from "@/lib/errors";
import { getCertificate } from "@/server/services/certificate.service";

/** Staff view of a certificate (public data lives at /api/verify/:id). */
export async function GET(_req: Request, ctx: { params: Promise<{ certificateId: string }> }) {
  try {
    const { certificateId } = await ctx.params;
    await requireCertificateAccess(certificateId);
    const cert = await getCertificate(certificateId);
    if (!cert) throw new AppError("CERTIFICATE_NOT_FOUND", "Certificate not found.");
    return Response.json({
      certificateId: cert.certificateId,
      status: cert.status,
      certificateType: cert.certificateType,
      issuedAt: cert.issuedAt,
      revokedAt: cert.revokedAt,
      event: cert.event.name,
      participant: cert.participantName,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
