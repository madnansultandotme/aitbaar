import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth/auth";
import { db } from "@/lib/db/client";
import { sessionService } from "@/lib/services/session.service";
import { z } from "zod";

const createSessionSchema = z.object({
  eventId: z.string().cuid(),
  dayId: z.string().cuid(),
  type: z.enum([
    "KEYNOTE",
    "PANEL",
    "WORKSHOP",
    "TALK",
    "NETWORKING",
    "BREAK",
    "OPENING",
    "CLOSING",
  ]),
  title: z.string().min(1).max(255),
  description: z.string().optional().or(z.literal("")),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  location: z.string().max(255).optional().or(z.literal("")),
  speakerIds: z.array(z.string().cuid()).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const validated = createSessionSchema.parse(body);

    // Verify user owns the event or is admin
    const event = await db.event.findUnique({
      where: { id: validated.eventId },
      select: { createdById: true },
    });

    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    if (event.createdById !== session.user.id && session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Verify day belongs to event
    const day = await db.eventDay.findUnique({
      where: { id: validated.dayId },
      select: { eventId: true },
    });

    if (!day || day.eventId !== validated.eventId) {
      return NextResponse.json({ error: "Invalid day" }, { status: 400 });
    }

    const newSession = await sessionService.createSession({
      ...validated,
      description: validated.description || undefined,
      location: validated.location || undefined,
    });

    return NextResponse.json(newSession);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Validation error", details: error.issues },
        { status: 400 }
      );
    }

    console.error("Failed to create session:", error);
    return NextResponse.json(
      { error: "Failed to create session" },
      { status: 500 }
    );
  }
}
