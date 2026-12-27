import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth/auth";
import { db } from "@/lib/db/client";
import { getStorage } from "@/lib/storage";
import { randomUUID } from "crypto";

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

async function verifyEventAccess(eventId: string, userId: string, role: string) {
  const event = await db.event.findUnique({
    where: { id: eventId },
    select: { createdById: true, heroImageKey: true },
  });

  if (!event) {
    return { authorized: false, event: null };
  }

  const authorized = event.createdById === userId || role === "ADMIN";

  return { authorized, event };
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

    const { authorized, event } = await verifyEventAccess(
      id,
      session.user.id,
      session.user.role ?? "HOST"
    );

    if (!authorized || !event) {
      return NextResponse.json(
        { error: event ? "Forbidden" : "Event not found" },
        { status: event ? 403 : 404 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "File too large (max 10MB)" },
        { status: 400 }
      );
    }

    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: "Invalid file type. Only JPEG, PNG, and WebP allowed." },
        { status: 400 }
      );
    }

    const storage = getStorage();

    // Delete old hero if exists
    if (event.heroImageKey) {
      try {
        await storage.delete(event.heroImageKey);
      } catch (err) {
        console.error("Failed to delete old hero:", err);
      }
    }

    // Upload new hero
    const ext = file.name.split(".").pop() || "jpg";
    const key = `events/${id}/hero-${randomUUID()}.${ext}`;

    const buffer = Buffer.from(await file.arrayBuffer());
    await storage.upload(key, buffer, file.type);
    const url = storage.getUrl(key);

    // Update event
    await db.event.update({
      where: { id },
      data: {
        heroImage: url,
        heroImageKey: key,
      },
    });

    return NextResponse.json({ heroImage: url, heroImageKey: key });
  } catch (error) {
    console.error("Failed to upload hero image:", error);
    return NextResponse.json(
      { error: "Failed to upload hero image" },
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

    const { authorized, event } = await verifyEventAccess(
      id,
      session.user.id,
      session.user.role ?? "HOST"
    );

    if (!authorized || !event) {
      return NextResponse.json(
        { error: event ? "Forbidden" : "Event not found" },
        { status: event ? 403 : 404 }
      );
    }

    if (event.heroImageKey) {
      const storage = getStorage();
      try {
        await storage.delete(event.heroImageKey);
      } catch (err) {
        console.error("Failed to delete hero image:", err);
      }
    }

    await db.event.update({
      where: { id },
      data: {
        heroImage: null,
        heroImageKey: null,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete hero image:", error);
    return NextResponse.json(
      { error: "Failed to delete hero image" },
      { status: 500 }
    );
  }
}
