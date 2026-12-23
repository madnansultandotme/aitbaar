import { requireHost } from "@/lib/auth/authorization";
import { toErrorResponse } from "@/lib/errors";
import { assertSameOrigin } from "@/lib/security/csrf";
import { createEvent, listEvents } from "@/server/services/event.service";

export async function GET(req: Request) {
  try {
    const user = await requireHost();
    const url = new URL(req.url);
    const result = await listEvents(user, {
      page: Number(url.searchParams.get("page") ?? 1) || 1,
      q: url.searchParams.get("q") ?? undefined,
    });
    return Response.json(result);
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await requireHost();
    const event = await createEvent(user, await req.json().catch(() => ({})));
    return Response.json(event, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
