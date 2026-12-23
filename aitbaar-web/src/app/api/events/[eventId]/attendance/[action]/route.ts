import { requireHost } from "@/lib/auth/authorization";
import { AppError, toErrorResponse } from "@/lib/errors";
import { assertSameOrigin } from "@/lib/security/csrf";
import { closeAttendance, openAttendance } from "@/server/services/attendance.service";

export async function POST(req: Request, ctx: { params: Promise<{ eventId: string; action: string }> }) {
  try {
    assertSameOrigin(req);
    const { eventId, action } = await ctx.params;
    const user = await requireHost();
    if (action === "open") return Response.json(await openAttendance(user, eventId));
    if (action === "close") return Response.json(await closeAttendance(user, eventId));
    throw new AppError("NOT_FOUND", "Not found.");
  } catch (error) {
    return toErrorResponse(error);
  }
}
