import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth/auth";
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

async function verifySessionAccess(sessionId: string, userId: string, role: string) {
  const session = await db.eventSession.findUnique({
    where: { id: sessionId },
    include: {
      event: {
        select: { createdById: true },
      },
    },
  });

  if (!session) {
    return { authorized: false, session: null };
  }

  const authorized =
    session.event.createdById === userId || role === "ADMIN";

  return { authorized, session };
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { authorized, session: eventSession } = await verifySessionAccess(
      id,
      session.user.id,
      session.user.role ?? "HOST"
    );

    if (!authorized || !eventSession) {
      return NextResponse.json(
        { error: eventSession ? "Forbidden" : "Session not found" },
        { status: eventSession ? 403 : 404 }
      );
    }

    const body = await req.json();
    const validated = updateSessionSchema.parse(body);

    const updated = await sessionService.updateSession(id, {
      type: validated.type,
      title: validated.title,
      description: validated.description || null,
      startTime: validated.startTime,
      endTime: validated.endTime,
      location: validated.location || null,
      speakerIds: validated.speakerIds,
    });

    return NextResponse.json(updated);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Validation error", details: error.issues },
        { status: 400 }
      );
    }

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
    const { id } = await params;
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { authorized, session: eventSession } = await verifySessionAccess(
      id,
      session.user.id,
      session.user.role ?? "HOST"
    );

    if (!authorized || !eventSession) {
      return NextResponse.json(
        { error: eventSession ? "Forbidden" : "Session not found" },
        { status: eventSession ? 403 : 404 }
      );
    }

    await sessionService.deleteSession(id);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete session:", error);
    return NextResponse.json(
      { error: "Failed to delete session" },
      { status: 500 }
    );
  }
}
