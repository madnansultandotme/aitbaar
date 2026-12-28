import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireEventAccess } from "@/lib/auth/authorization";
import { AppError } from "@/lib/errors";
import { assertSameOrigin } from "@/lib/security/csrf";
import { db } from "@/lib/db/client";
import { getStorage } from "@/lib/storage";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const EXTENSIONS: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

async function getEvent(eventId: string) {
  await requireEventAccess(eventId);
  return db.event.findUnique({ where: { id: eventId }, select: { eventLogoKey: true } });
}

function errorResponse(error: unknown) {
  if (error instanceof AppError) return NextResponse.json({ error: error.message }, { status: error.status });
  console.error("Event logo operation failed:", error);
  return NextResponse.json({ error: "The event logo could not be updated. Please try again." }, { status: 500 });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(req);
    const { id } = await params;
    const event = await getEvent(id);
    if (!event) throw new AppError("NOT_FOUND", "Event not found.");

    const file = (await req.formData()).get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "Choose an image to upload." }, { status: 400 });
    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: "Choose an image smaller than 5 MB." }, { status: 400 });
    }
    const extension = EXTENSIONS[file.type];
    if (!extension) return NextResponse.json({ error: "Use a JPEG, PNG, or WebP image." }, { status: 400 });

    const storage = getStorage();
    const key = `events/${id}/logo-${randomUUID()}.${extension}`;
    const buffer = Buffer.from(await file.arrayBuffer());
    await storage.upload(key, buffer, file.type);
    const url = storage.getUrl(key);

    try {
      await db.event.update({ where: { id }, data: { eventLogoUrl: url, eventLogoKey: key } });
    } catch (error) {
      await storage.delete(key).catch((cleanupError) => console.error("Failed to clean up unreferenced event logo:", cleanupError));
      throw error;
    }

    if (event.eventLogoKey) {
      await storage.delete(event.eventLogoKey).catch((error) => console.error("Failed to delete replaced event logo:", error));
    }
    return NextResponse.json({ eventLogoUrl: url, eventLogoKey: key });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(req);
    const { id } = await params;
    const event = await getEvent(id);
    if (!event) throw new AppError("NOT_FOUND", "Event not found.");

    await db.event.update({ where: { id }, data: { eventLogoUrl: null, eventLogoKey: null } });
    if (event.eventLogoKey) {
      await getStorage().delete(event.eventLogoKey).catch((error) => console.error("Failed to delete removed event logo:", error));
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    return errorResponse(error);
  }
}
