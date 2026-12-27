import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/auth";
import { db } from "@/lib/db/client";
import { restoreDeadline } from "@/lib/auth/account-state";
import { writeAudit } from "@/server/services/audit.service";

export async function POST() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, deletedAt: true, anonymizedAt: true, suspendedAt: true },
  });

  if (!user || user.anonymizedAt || user.suspendedAt) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!user.deletedAt) {
    return NextResponse.json({ error: "Account is not deleted" }, { status: 400 });
  }

  // Check if still within 90-day window
  const deadline = restoreDeadline(user.deletedAt);
  if (new Date() > deadline) {
    return NextResponse.json({ error: "Restore period has expired" }, { status: 403 });
  }

  try {
    // Restore account: clear deletedAt timestamp
    await db.user.update({
      where: { id: user.id },
      data: { deletedAt: null },
    });

    await writeAudit({
      userId: user.id,
      action: "ACCOUNT_RESTORED",
      entityType: "User",
      entityId: user.id,
      metadata: { restoredAt: new Date().toISOString() },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[restore-account]", error);
    return NextResponse.json({ error: "Restore failed" }, { status: 500 });
  }
}
