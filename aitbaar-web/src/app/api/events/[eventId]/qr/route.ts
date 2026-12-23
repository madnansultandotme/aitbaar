import { requireEventAccess } from "@/lib/auth/authorization";
import { db } from "@/lib/db/client";
import { AppError, toErrorResponse } from "@/lib/errors";
import { attendanceUrl, eventPublicUrl, qrPngBuffer } from "@/lib/qr";
import { currentLiveCode } from "@/lib/security/checkin-code";
import { ensureOrganizerProfile } from "@/server/services/organizer-profile.service";

/**
 * QR codes for an event, for organizers only.
 *   default       → the check-in link (secret attendance token)
 *   ?for=page     → the event's public page
 */
export async function GET(req: Request, ctx: { params: Promise<{ eventId: string }> }) {
  try {
    const { eventId } = await ctx.params;
    await requireEventAccess(eventId);
    const event = await db.event.findUniqueOrThrow({
      where: { id: eventId },
      select: {
        attendanceToken: true,
        slug: true,
        checkInMode: true,
        checkInLiveCode: true,
        createdBy: { select: { id: true, name: true } },
        days: { select: { id: true, attendanceToken: true } },
      },
    });
    const params = new URL(req.url).searchParams;
    const forPage = params.get("for") === "page";
    const dayId = params.get("day");
    let target: string;
    if (forPage) {
      const profile = await ensureOrganizerProfile(event.createdBy);
      target = eventPublicUrl(profile.slug, event.slug);
    } else {
      let token: string;
      if (event.checkInMode === "DAY_LINKS") {
        // Each day has its own link; the event-wide one does nothing in this mode, so never draw a QR for it.
        const day = event.days.find((d) => d.id === dayId);
        if (!day?.attendanceToken) throw new AppError("INVALID_INPUT", "This event uses a separate check-in link for each day. Choose a day.");
        token = day.attendanceToken;
      } else {
        token = event.attendanceToken;
      }
      target = attendanceUrl(token);
      // The live check-in screen asks for `live=1`: its QR carries the code of the current minute.
      if (event.checkInLiveCode && params.get("live") === "1") target += `?c=${currentLiveCode(token).code}`;
    }
    const png = await qrPngBuffer(target, 1024);
    return new Response(new Uint8Array(png), {
      headers: {
        "Content-Type": "image/png",
        "Content-Disposition": `inline; filename="${forPage ? "page" : "check-in"}-${event.slug}.png"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
