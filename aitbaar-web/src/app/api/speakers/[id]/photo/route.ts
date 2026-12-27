import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth/auth";
import { db } from "@/lib/db/client";
import { speakerService } from "@/lib/services/speaker.service";
import { getStorage } from "@/lib/storage";
import { randomUUID } from "crypto";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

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

export async function POST(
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

    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "File too large (max 5MB)" },
        { status: 400 }
      );
    }

    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: "Invalid file type. Only JPEG, PNG, WebP, and GIF allowed." },
        { status: 400 }
      );
    }

    const storage = getStorage();

    // Delete old photo if exists
    if (speaker.photoKey) {
      try {
        await storage.delete(speaker.photoKey);
      } catch (err) {
        console.error("Failed to delete old speaker photo:", err);
        // Continue with upload even if deletion fails
      }
    }

    // Upload new photo
    const ext = file.name.split(".").pop() || "jpg";
    const key = `speakers/${speaker.eventId}/${id}-${randomUUID()}.${ext}`;

    const buffer = Buffer.from(await file.arrayBuffer());
    await storage.upload(key, buffer, file.type);
    const url = storage.getUrl(key);

    // Update speaker with new photo
    const updated = await speakerService.updateSpeaker(id, {
      photoUrl: url,
      photoKey: key,
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Failed to upload speaker photo:", error);
    return NextResponse.json(
      { error: "Failed to upload photo" },
      { status: 500 }
    );
  }
}
