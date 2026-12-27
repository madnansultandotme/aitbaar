import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth/auth";
import { db } from "@/lib/db/client";
import { speakerService } from "@/lib/services/speaker.service";
import { z } from "zod";

const createSpeakerSchema = z.object({
  eventId: z.string().cuid(),
  name: z.string().min(1).max(255),
  title: z.string().max(255).optional(),
  organization: z.string().max(255).optional(),
  bio: z.string().optional(),
  linkedIn: z.string().url().optional().or(z.literal("")),
  twitter: z.string().url().optional().or(z.literal("")),
  website: z.string().url().optional().or(z.literal("")),
});

export async function POST(req: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const validated = createSpeakerSchema.parse(body);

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

    const speaker = await speakerService.createSpeaker({
      ...validated,
      linkedIn: validated.linkedIn || undefined,
      twitter: validated.twitter || undefined,
      website: validated.website || undefined,
    });

    return NextResponse.json(speaker);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Validation error", details: error.issues },
        { status: 400 }
      );
    }

    console.error("Failed to create speaker:", error);
    return NextResponse.json(
      { error: "Failed to create speaker" },
      { status: 500 }
    );
  }
}
