import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth/auth";
import { db } from "@/lib/db/client";
import { speakerService } from "@/lib/services/speaker.service";
import { getStorage } from "@/lib/storage";
import { z } from "zod";

const updateSpeakerSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  title: z.string().max(255).optional().or(z.literal("")),
  organization: z.string().max(255).optional().or(z.literal("")),
  bio: z.string().optional().or(z.literal("")),
  linkedIn: z.string().url().optional().or(z.literal("")),
  twitter: z.string().url().optional().or(z.literal("")),
  website: z.string().url().optional().or(z.literal("")),
  removePhoto: z.boolean().optional(),
});

async function verifySpeakerAccess(speakerId: string, userId: string, role: string) {
  const speaker = await db.speaker.findUnique({
    where: { id: speakerId },
    include: {
      event: {
        select: { createdById: true },
      },
    },
  });

  if (!speaker) {
    return { authorized: false, speaker: null };
  }

  const authorized =
    speaker.event.createdById === userId || role === "ADMIN";

  return { authorized, speaker };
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

    const { authorized, speaker } = await verifySpeakerAccess(
      id,
      session.user.id,
      session.user.role ?? "HOST"
    );

    if (!authorized || !speaker) {
      return NextResponse.json(
        { error: speaker ? "Forbidden" : "Speaker not found" },
        { status: speaker ? 403 : 404 }
      );
    }

    const body = await req.json();
    const validated = updateSpeakerSchema.parse(body);

    // Handle photo removal
    if (validated.removePhoto && speaker.photoKey) {
      const storage = getStorage();
      await storage.delete(speaker.photoKey);
    }

    const updated = await speakerService.updateSpeaker(id, {
      name: validated.name,
      title: validated.title || null,
      organization: validated.organization || null,
      bio: validated.bio || null,
      linkedIn: validated.linkedIn || null,
      twitter: validated.twitter || null,
      website: validated.website || null,
      ...(validated.removePhoto && { photoUrl: null, photoKey: null }),
    });

    return NextResponse.json(updated);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Validation error", details: error.issues },
        { status: 400 }
      );
    }

    console.error("Failed to update speaker:", error);
    return NextResponse.json(
      { error: "Failed to update speaker" },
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

    const { authorized, speaker } = await verifySpeakerAccess(
      id,
      session.user.id,
      session.user.role ?? "HOST"
    );

    if (!authorized || !speaker) {
      return NextResponse.json(
        { error: speaker ? "Forbidden" : "Speaker not found" },
        { status: speaker ? 403 : 404 }
      );
    }

    // Delete photo from storage if exists
    if (speaker.photoKey) {
      const storage = getStorage();
      try {
        await storage.delete(speaker.photoKey);
      } catch (err) {
        console.error("Failed to delete speaker photo:", err);
        // Continue with speaker deletion even if photo deletion fails
      }
    }

    await speakerService.deleteSpeaker(id);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete speaker:", error);
    return NextResponse.json(
      { error: "Failed to delete speaker" },
      { status: 500 }
    );
  }
}
