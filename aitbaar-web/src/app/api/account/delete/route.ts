import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/auth";
import { db } from "@/lib/db/client";
import { writeAudit } from "@/server/services/audit.service";

export async function POST() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, role: true, deletedAt: true, anonymizedAt: true, suspendedAt: true },
  });

  if (!user || user.anonymizedAt || user.suspendedAt) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (user.role === "ADMIN") {
    return NextResponse.json({ error: "The platform admin account cannot be deleted" }, { status: 403 });
  }
  if (user.deletedAt) {
    return NextResponse.json({ error: "Account is already deleted" }, { status: 400 });
  }

  try {
    // Soft delete: set deletedAt timestamp
    await db.user.update({
      where: { id: user.id },
      data: { deletedAt: new Date() },
    });

    await writeAudit({
      userId: user.id,
      action: "ACCOUNT_DELETION_REQUESTED",
      entityType: "User",
      entityId: user.id,
      metadata: { restoreDeadline: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString() },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[delete-account]", error);
    return NextResponse.json({ error: "Delete failed" }, { status: 500 });
  }
}
