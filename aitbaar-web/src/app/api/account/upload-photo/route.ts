import { headers } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/auth";
import { db } from "@/lib/db/client";
import { getStorage } from "@/lib/storage";
import { AVATAR_KEY_PREFIX, AVATAR_FILE_PATTERN } from "@/lib/avatar";
import { writeAudit } from "@/server/services/audit.service";

export async function POST(request: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, deletedAt: true, anonymizedAt: true, suspendedAt: true, image: true },
  });

  if (!user || user.anonymizedAt || user.suspendedAt) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (user.deletedAt) {
    return NextResponse.json({ error: "Restore your account first" }, { status: 403 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("photo");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    // Validate file type
    if (!["image/png", "image/jpeg", "image/jpg"].includes(file.type)) {
      return NextResponse.json({ error: "Only PNG and JPEG images are supported" }, { status: 400 });
    }

    // Validate file size (5MB max)
    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ error: "Image must be smaller than 5MB" }, { status: 400 });
    }

    // Generate a unique filename
    const ext = file.type === "image/png" ? "png" : "jpg";
    const filename = `${crypto.randomUUID().replace(/-/g, "").slice(0, 24)}.${ext}`;
    const key = `${AVATAR_KEY_PREFIX}${filename}`;

    // Upload to storage
    const buffer = Buffer.from(await file.arrayBuffer());
    const storage = getStorage();
    await storage.upload(key, buffer, file.type);

    // Delete old avatar if exists
    if (user.image) {
      const oldKey = user.image.replace("/api/storage/", "");
      if (oldKey.startsWith(AVATAR_KEY_PREFIX) && AVATAR_FILE_PATTERN.test(oldKey.slice(AVATAR_KEY_PREFIX.length))) {
        await storage.delete(oldKey).catch(() => {
          /* old file might not exist */
        });
      }
    }

    // Update user record
    const avatarUrl = `/avatars/${filename}`;
    await db.user.update({
      where: { id: user.id },
      data: { image: avatarUrl },
    });

    await writeAudit({
      userId: user.id,
      action: "ACCOUNT_PROFILE_UPDATED",
      entityType: "User",
      entityId: user.id,
      metadata: { change: "photo-uploaded" },
    });

    return NextResponse.json({ success: true, image: avatarUrl });
  } catch (error) {
    console.error("[upload-photo]", error);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
