import { z } from "zod";
import { AppError, toErrorResponse } from "@/lib/errors";
import { ipFromHeaders } from "@/lib/security/rate-limit";
import { markAttendance } from "@/server/services/attendance.service";

export async function POST(req: Request, ctx: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await ctx.params;
    const body = z
      .object({ email: z.string().max(320), code: z.string().max(32).optional() })
      .safeParse(await req.json().catch(() => null));
    if (!body.success) throw new AppError("INVALID_INPUT", "Enter your registered email.");
    const result = await markAttendance(token, body.data.email, { ip: ipFromHeaders(req.headers), liveCode: body.data.code ?? null });
    return Response.json({ message: "Attendance marked successfully.", ...result });
  } catch (error) {
    return toErrorResponse(error);
  }
}
