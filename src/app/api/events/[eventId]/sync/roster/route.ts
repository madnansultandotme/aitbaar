import { requireHost } from "@/lib/auth/authorization";
import { toErrorResponse } from "@/lib/errors";
import { assertSameOrigin } from "@/lib/security/csrf";
import { getOfflineSyncRoster } from "@/server/services/attendance.service";

type Ctx = { params: Promise<{ eventId: string }> };

export async function GET(req: Request, ctx: Ctx) {
  try {
    assertSameOrigin(req);
    const { eventId } = await ctx.params;
    return Response.json(await getOfflineSyncRoster(await requireHost(), eventId));
  } catch (error) {
    return toErrorResponse(error);
  }
}
