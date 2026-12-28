import { NextRequest, NextResponse } from "next/server";
import { requireEventAccess } from "@/lib/auth/authorization";
import { AppError } from "@/lib/errors";
import { assertSameOrigin } from "@/lib/security/csrf";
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

async function getSpeakerForMutation(speakerId: string) {
  return db.speaker.findUnique({ where: { id: speakerId }, select: { eventId: true, photoKey: true } });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    assertSameOrigin(req);
    const { id } = await params;
    const speaker = await getSpeakerForMutation(id);
    if (!speaker) return NextResponse.json({ error: "Speaker not found" }, { status: 404 });
    await requireEventAccess(speaker.eventId);

    const body = await req.json();
    const validated = updateSpeakerSchema.parse(body);

    const updated = await speakerService.updateSpeaker(id, {
      name: validated.name,
      title: validated.title === undefined ? undefined : validated.title || null,
      organization: validated.organization === undefined ? undefined : validated.organization || null,
      bio: validated.bio === undefined ? undefined : validated.bio || null,
      linkedIn: validated.linkedIn === undefined ? undefined : validated.linkedIn || null,
      twitter: validated.twitter === undefined ? undefined : validated.twitter || null,
      website: validated.website === undefined ? undefined : validated.website || null,
      ...(validated.removePhoto && { photoUrl: null, photoKey: null }),
    });

    if (validated.removePhoto && speaker.photoKey) {
      try {
        await getStorage().delete(speaker.photoKey);
      } catch (error) {
        console.error("Failed to delete removed speaker photo:", error);
      }
    }

    return NextResponse.json(updated);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message ?? "Check the speaker details and try again." }, { status: 400 });
    }
    if (error instanceof AppError) return NextResponse.json({ error: error.message }, { status: error.status });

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
    assertSameOrigin(req);
    const { id } = await params;
    const speaker = await getSpeakerForMutation(id);
    if (!speaker) return NextResponse.json({ error: "Speaker not found" }, { status: 404 });
    await requireEventAccess(speaker.eventId);

    await speakerService.deleteSpeaker(id);

    if (speaker.photoKey) {
      try {
        await getStorage().delete(speaker.photoKey);
      } catch (error) {
        console.error("Failed to delete speaker photo:", error);
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof AppError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Failed to delete speaker:", error);
    return NextResponse.json(
      { error: "Failed to delete speaker" },
      { status: 500 }
    );
  }
}
