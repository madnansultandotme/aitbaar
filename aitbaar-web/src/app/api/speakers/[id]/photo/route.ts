import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireEventAccess } from "@/lib/auth/authorization";
import { AppError } from "@/lib/errors";
import { assertSameOrigin } from "@/lib/security/csrf";
import { db } from "@/lib/db/client";
import { speakerService } from "@/lib/services/speaker.service";
import { getStorage } from "@/lib/storage";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

function errorResponse(error: unknown) {
  if (error instanceof AppError) return NextResponse.json({ error: error.message }, { status: error.status });
  console.error("Speaker photo operation failed:", error);
  return NextResponse.json({ error: "The speaker photo could not be updated. Please try again." }, { status: 500 });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(req);
    const { id } = await params;
    const speaker = await db.speaker.findUnique({ where: { id }, select: { eventId: true, photoKey: true } });
    if (!speaker) throw new AppError("NOT_FOUND", "Speaker not found.");
    await requireEventAccess(speaker.eventId);

    const file = (await req.formData()).get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "Choose an image to upload." }, { status: 400 });
    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: "Choose an image smaller than 5 MB." }, { status: 400 });
    }
    const extension = EXTENSIONS[file.type];
    if (!extension) return NextResponse.json({ error: "Use a JPEG, PNG, WebP, or GIF image." }, { status: 400 });

    const storage = getStorage();
    const key = `speakers/${speaker.eventId}/${id}-${randomUUID()}.${extension}`;
    const buffer = Buffer.from(await file.arrayBuffer());
    await storage.upload(key, buffer, file.type);
    const url = storage.getUrl(key);

    let updated;
    try {
      updated = await speakerService.updateSpeaker(id, { photoUrl: url, photoKey: key });
    } catch (error) {
      await storage.delete(key).catch((cleanupError) => console.error("Failed to clean up unreferenced speaker photo:", cleanupError));
      throw error;
    }

    if (speaker.photoKey) {
      await storage.delete(speaker.photoKey).catch((error) => console.error("Failed to delete replaced speaker photo:", error));
    }
    return NextResponse.json(updated);
  } catch (error) {
    return errorResponse(error);
  }
}
