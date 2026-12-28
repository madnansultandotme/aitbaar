import { NextRequest, NextResponse } from "next/server";
import { requireEventAccess } from "@/lib/auth/authorization";
import { AppError } from "@/lib/errors";
import { assertSameOrigin } from "@/lib/security/csrf";
import { db } from "@/lib/db/client";
import { z } from "zod";

const updatePublicSettingsSchema = z.object({
  introVideoUrl: z.string().url().refine((value) => {
    try {
      return ["youtube.com", "www.youtube.com", "youtu.be", "vimeo.com", "www.vimeo.com"].includes(new URL(value).hostname);
    } catch {
      return false;
    }
  }, "Use a YouTube or Vimeo URL.").nullable().optional(),
  publicPageEnabled: z.boolean().optional(),
  showStats: z.boolean().optional(),
  showSpeakers: z.boolean().optional(),
  showSchedule: z.boolean().optional(),
  showFAQ: z.boolean().optional(),
  expectedAttendees: z.number().int().min(0).nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    assertSameOrigin(req);
    const { id } = await params;
    await requireEventAccess(id);

    const body = await req.json();
    const validated = updatePublicSettingsSchema.parse(body);

    const updated = await db.event.update({
      where: { id },
      data: validated,
      select: {
        id: true,
        introVideoUrl: true,
        publicPageEnabled: true,
        showStats: true,
        showSpeakers: true,
        showSchedule: true,
        showFAQ: true,
        expectedAttendees: true,
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message ?? "Check the public page settings and try again." }, { status: 400 });
    }
    if (error instanceof AppError) return NextResponse.json({ error: error.message }, { status: error.status });

    console.error("Failed to update public settings:", error);
    return NextResponse.json(
      { error: "Failed to update settings" },
      { status: 500 }
    );
  }
}
