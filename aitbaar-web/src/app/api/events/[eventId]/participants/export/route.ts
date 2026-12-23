import { requireEventAccess } from "@/lib/auth/authorization";
import { db } from "@/lib/db/client";
import { toErrorResponse } from "@/lib/errors";
import { exportParticipantsCsv, GUEST_SORTS, GUEST_TABS, type GuestListOptions } from "@/server/services/participant.service";

const FILTERS = ["present", "absent", "complete", "partial"] as const;

/** `?tab=&q=&ticket=&sort=&filter=` exports the current view; no parameters exports every guest. */
function optionsFrom(url: URL): GuestListOptions {
  const p = url.searchParams;
  const pick = <T extends string>(list: readonly T[], v: string | null) => list.find((x) => x === v);
  return {
    tab: pick(GUEST_TABS, p.get("tab")) ?? "all",
    q: p.get("q")?.slice(0, 200) || undefined,
    ticketTypeId: p.get("ticket")?.slice(0, 64) || undefined,
    sort: pick(GUEST_SORTS, p.get("sort")),
    filter: pick(FILTERS, p.get("filter")),
  };
}

export async function GET(req: Request, ctx: { params: Promise<{ eventId: string }> }) {
  try {
    const { eventId } = await ctx.params;
    const user = await requireEventAccess(eventId);
    const options = optionsFrom(new URL(req.url));
    const filtered = new URL(req.url).searchParams.size > 0;
    const [csv, event] = await Promise.all([
      exportParticipantsCsv(user, eventId, options),
      db.event.findUniqueOrThrow({ where: { id: eventId }, select: { slug: true } }),
    ]);
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${event.slug}-guests${filtered ? "-filtered" : ""}.csv"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
