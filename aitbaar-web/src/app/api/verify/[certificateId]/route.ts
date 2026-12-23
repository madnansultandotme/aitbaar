import { AppError, toErrorResponse } from "@/lib/errors";
import { enforceRateLimit, ipFromHeaders, RATE_LIMITS } from "@/lib/security/rate-limit";
import { verifyCertificate } from "@/server/services/certificate.service";

export async function GET(req: Request, ctx: { params: Promise<{ certificateId: string }> }) {
  try {
    await enforceRateLimit(RATE_LIMITS.verify, ipFromHeaders(req.headers));
    const { certificateId } = await ctx.params;
    const result = await verifyCertificate(certificateId);
    if (!result) throw new AppError("CERTIFICATE_NOT_FOUND", "Certificate not found.");
    return Response.json(result);
  } catch (error) {
    return toErrorResponse(error);
  }
}
