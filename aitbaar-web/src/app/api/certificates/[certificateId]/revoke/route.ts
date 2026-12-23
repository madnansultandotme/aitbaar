import { z } from "zod";
import { requireHost } from "@/lib/auth/authorization";
import { AppError, toErrorResponse } from "@/lib/errors";
import { assertSameOrigin } from "@/lib/security/csrf";
import { revokeCertificate } from "@/server/services/certificate.service";

export async function POST(req: Request, ctx: { params: Promise<{ certificateId: string }> }) {
  try {
    assertSameOrigin(req);
    const { certificateId } = await ctx.params;
    const user = await requireHost();
    const body = z.object({ reason: z.string().max(500).optional() }).safeParse(await req.json().catch(() => ({})));
    if (!body.success) throw new AppError("INVALID_INPUT", "The reason must be text of at most 500 characters.");
    const cert = await revokeCertificate(user, certificateId, body.data.reason);
    return Response.json({ certificateId: cert.certificateId, status: cert.status });
  } catch (error) {
    return toErrorResponse(error);
  }
}
