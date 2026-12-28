import { NextRequest, NextResponse } from "next/server";
import { requireEventAccess } from "@/lib/auth/authorization";
import { AppError } from "@/lib/errors";
import { assertSameOrigin } from "@/lib/security/csrf";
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
    assertSameOrigin(req);
    const body = await req.json();
    const validated = createSpeakerSchema.parse(body);
    await requireEventAccess(validated.eventId);

    const speaker = await speakerService.createSpeaker({
      ...validated,
      linkedIn: validated.linkedIn || undefined,
      twitter: validated.twitter || undefined,
      website: validated.website || undefined,
    });

    return NextResponse.json(speaker);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message ?? "Check the speaker details and try again." }, { status: 400 });
    }
    if (error instanceof AppError) return NextResponse.json({ error: error.message }, { status: error.status });

    console.error("Failed to create speaker:", error);
    return NextResponse.json(
      { error: "Failed to create speaker" },
      { status: 500 }
    );
  }
}
