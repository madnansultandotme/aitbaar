import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/auth";
import { db } from "@/lib/db/client";
import { getStorage } from "@/lib/storage";
import { AVATAR_KEY_PREFIX, AVATAR_FILE_PATTERN } from "@/lib/avatar";
import { writeAudit } from "@/server/services/audit.service";

export async function POST() {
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
  if (!user.image) {
    return NextResponse.json({ error: "No photo to remove" }, { status: 400 });
  }

  try {
    // Delete from storage
    const storage = getStorage();
    const key = user.image.replace("/api/storage/", "");
    if (key.startsWith(AVATAR_KEY_PREFIX) && AVATAR_FILE_PATTERN.test(key.slice(AVATAR_KEY_PREFIX.length))) {
      await storage.delete(key).catch(() => {
        /* file might not exist */
      });
    }

    // Update user record
    await db.user.update({
      where: { id: user.id },
      data: { image: null },
    });

    await writeAudit({
      userId: user.id,
      action: "ACCOUNT_PROFILE_UPDATED",
      entityType: "User",
      entityId: user.id,
      metadata: { change: "photo-removed" },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[remove-photo]", error);
    return NextResponse.json({ error: "Remove failed" }, { status: 500 });
  }
}
