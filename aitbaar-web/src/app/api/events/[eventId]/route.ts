import { requireHost } from "@/lib/auth/authorization";
import { toErrorResponse } from "@/lib/errors";
import { assertSameOrigin } from "@/lib/security/csrf";
import { getEventWithStats, updateEvent } from "@/server/services/event.service";

type Ctx = { params: Promise<{ eventId: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  try {
    const { eventId } = await ctx.params;
    return Response.json(await getEventWithStats(await requireHost(), eventId));
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function PATCH(req: Request, ctx: Ctx) {
  try {
    assertSameOrigin(req);
    const { eventId } = await ctx.params;
    const user = await requireHost();
    return Response.json(await updateEvent(user, eventId, await req.json().catch(() => ({}))));
  } catch (error) {
    return toErrorResponse(error);
  }
}
