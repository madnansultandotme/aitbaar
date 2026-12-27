import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth/auth";
import { db } from "@/lib/db/client";
import { getStorage } from "@/lib/storage";
import { randomUUID } from "crypto";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/svg+xml"];

async function verifyEventAccess(eventId: string, userId: string, role: string) {
  const event = await db.event.findUnique({
    where: { id: eventId },
    select: { createdById: true, eventLogoKey: true },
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
        { error: "File too large (max 5MB)" },
        { status: 400 }
      );
    }

    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: "Invalid file type. Only JPEG, PNG, WebP, and SVG allowed." },
        { status: 400 }
      );
    }

    const storage = getStorage();

    // Delete old logo if exists
    if (event.eventLogoKey) {
      try {
        await storage.delete(event.eventLogoKey);
      } catch (err) {
        console.error("Failed to delete old logo:", err);
      }
    }

    // Upload new logo
    const ext = file.name.split(".").pop() || "png";
    const key = `events/${id}/logo-${randomUUID()}.${ext}`;

    const buffer = Buffer.from(await file.arrayBuffer());
    await storage.upload(key, buffer, file.type);
    const url = storage.getUrl(key);

    // Update event
    await db.event.update({
      where: { id },
      data: {
        eventLogoUrl: url,
        eventLogoKey: key,
      },
    });

    return NextResponse.json({ eventLogoUrl: url, eventLogoKey: key });
  } catch (error) {
    console.error("Failed to upload logo:", error);
    return NextResponse.json(
      { error: "Failed to upload logo" },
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

    if (event.eventLogoKey) {
      const storage = getStorage();
      try {
        await storage.delete(event.eventLogoKey);
      } catch (err) {
        console.error("Failed to delete logo:", err);
      }
    }

    await db.event.update({
      where: { id },
      data: {
        eventLogoUrl: null,
        eventLogoKey: null,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete logo:", error);
    return NextResponse.json(
      { error: "Failed to delete logo" },
      { status: 500 }
    );
  }
}
