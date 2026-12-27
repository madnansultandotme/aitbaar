import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth/auth";
import { db } from "@/lib/db/client";
import { faqService } from "@/lib/services/faq.service";
import { z } from "zod";

const updateFAQSchema = z.object({
  question: z.string().min(1).max(500).optional(),
  answer: z.string().min(1).optional(),
});

async function verifyFAQAccess(faqId: string, userId: string, role: string) {
  const faq = await db.eventFAQ.findUnique({
    where: { id: faqId },
    include: {
      event: {
        select: { createdById: true },
      },
    },
  });

  if (!faq) {
    return { authorized: false, faq: null };
  }

  const authorized = faq.event.createdById === userId || role === "ADMIN";

  return { authorized, faq };
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { authorized, faq } = await verifyFAQAccess(
      id,
      session.user.id,
      session.user.role ?? "HOST"
    );

    if (!authorized || !faq) {
      return NextResponse.json(
        { error: faq ? "Forbidden" : "FAQ not found" },
        { status: faq ? 403 : 404 }
      );
    }

    const body = await req.json();
    const validated = updateFAQSchema.parse(body);

    const updated = await faqService.updateFAQ(id, validated);

    return NextResponse.json(updated);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Validation error", details: error.issues },
        { status: 400 }
      );
    }

    console.error("Failed to update FAQ:", error);
    return NextResponse.json(
      { error: "Failed to update FAQ" },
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

    const { authorized, faq } = await verifyFAQAccess(
      id,
      session.user.id,
      session.user.role ?? "HOST"
    );

    if (!authorized || !faq) {
      return NextResponse.json(
        { error: faq ? "Forbidden" : "FAQ not found" },
        { status: faq ? 403 : 404 }
      );
    }

    await faqService.deleteFAQ(id);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete FAQ:", error);
    return NextResponse.json(
      { error: "Failed to delete FAQ" },
      { status: 500 }
    );
  }
}
