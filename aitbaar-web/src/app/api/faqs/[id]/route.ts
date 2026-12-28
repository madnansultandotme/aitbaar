import { NextRequest, NextResponse } from "next/server";
import { requireEventAccess } from "@/lib/auth/authorization";
import { AppError } from "@/lib/errors";
import { assertSameOrigin } from "@/lib/security/csrf";
import { db } from "@/lib/db/client";
import { faqService } from "@/lib/services/faq.service";
import { z } from "zod";

const updateFAQSchema = z.object({
  question: z.string().min(1).max(500).optional(),
  answer: z.string().min(1).optional(),
});

async function getFAQEventId(faqId: string) {
  return db.eventFAQ.findUnique({ where: { id: faqId }, select: { eventId: true } });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    assertSameOrigin(req);
    const { id } = await params;
    const faq = await getFAQEventId(id);
    if (!faq) return NextResponse.json({ error: "FAQ not found" }, { status: 404 });
    await requireEventAccess(faq.eventId);

    const body = await req.json();
    const validated = updateFAQSchema.parse(body);

    const updated = await faqService.updateFAQ(id, validated);

    return NextResponse.json(updated);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message ?? "Check the FAQ details and try again." }, { status: 400 });
    }
    if (error instanceof AppError) return NextResponse.json({ error: error.message }, { status: error.status });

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
    assertSameOrigin(req);
    const { id } = await params;
    const faq = await getFAQEventId(id);
    if (!faq) return NextResponse.json({ error: "FAQ not found" }, { status: 404 });
    await requireEventAccess(faq.eventId);

    await faqService.deleteFAQ(id);

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof AppError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Failed to delete FAQ:", error);
    return NextResponse.json(
      { error: "Failed to delete FAQ" },
      { status: 500 }
    );
  }
}
