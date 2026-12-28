import { NextRequest, NextResponse } from "next/server";
import { requireEventAccess } from "@/lib/auth/authorization";
import { AppError } from "@/lib/errors";
import { assertSameOrigin } from "@/lib/security/csrf";
import { db } from "@/lib/db/client";
import { sessionService } from "@/lib/services/session.service";
import { z } from "zod";

const updateSessionSchema = z.object({
  type: z
    .enum([
      "KEYNOTE",
      "PANEL",
      "WORKSHOP",
      "TALK",
      "NETWORKING",
      "BREAK",
      "OPENING",
      "CLOSING",
    ])
    .optional(),
  title: z.string().min(1).max(255).optional(),
  description: z.string().optional().or(z.literal("")),
  startTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  endTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  location: z.string().max(255).optional().or(z.literal("")),
  speakerIds: z.array(z.string().cuid()).optional(),
});


export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    assertSameOrigin(req);
    const { id } = await params;
    const eventSession = await db.eventSession.findUnique({ where: { id }, select: { eventId: true } });
    if (!eventSession) return NextResponse.json({ error: "Session not found" }, { status: 404 });
    await requireEventAccess(eventSession.eventId);

    const body = await req.json();
    const validated = updateSessionSchema.parse(body);

    const updated = await sessionService.updateSession(id, {
      type: validated.type,
      title: validated.title,
      description: validated.description === undefined ? undefined : validated.description || null,
      startTime: validated.startTime,
      endTime: validated.endTime,
      location: validated.location === undefined ? undefined : validated.location || null,
      speakerIds: validated.speakerIds,
    });

    return NextResponse.json(updated);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message ?? "Check the session details and try again." }, { status: 400 });
    }
    if (error instanceof AppError) return NextResponse.json({ error: error.message }, { status: error.status });

    console.error("Failed to update session:", error);
    return NextResponse.json(
      { error: "Failed to update session" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    assertSameOrigin(req);
    const { id } = await params;
    const eventSession = await db.eventSession.findUnique({ where: { id }, select: { eventId: true } });
    if (!eventSession) return NextResponse.json({ error: "Session not found" }, { status: 404 });
    await requireEventAccess(eventSession.eventId);

    await sessionService.deleteSession(id);

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof AppError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Failed to delete session:", error);
    return NextResponse.json(
      { error: "Failed to delete session" },
      { status: 500 }
    );
  }
}
