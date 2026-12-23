import { requireHost } from "@/lib/auth/authorization";
import { toErrorResponse } from "@/lib/errors";
import { assertSameOrigin } from "@/lib/security/csrf";
import { getOfflineSyncRoster } from "@/server/services/attendance.service";

type Ctx = { params: Promise<{ eventId: string }> };

export async function GET(req: Request, ctx: Ctx) {
  try {
    assertSameOrigin(req);
    const { eventId } = await ctx.params;
    const user = await requireHost();
    const roster = await getOfflineSyncRoster(user, eventId);
    return Response.json({ ...roster, mutations: [], results: [] });
  } catch (error) {
    return toErrorResponse(error);
  }
}
