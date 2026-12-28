import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db/client";

/**
 * Redirect legacy /events/[id]/public URLs to /e/[slug]
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ eventId: string }> }) {
  try {
    const { eventId } = await params;
    const event = await db.event.findUnique({
      where: { id: eventId },
      select: { slug: true },
    });

    if (!event) {
      return NextResponse.redirect(new URL("/", request.url), 301);
    }

    return NextResponse.redirect(new URL(`/e/${event.slug}`, request.url), 301);
  } catch {
    return NextResponse.redirect(new URL("/", request.url), 301);
  }
}
