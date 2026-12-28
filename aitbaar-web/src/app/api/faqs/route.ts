import { NextRequest, NextResponse } from "next/server";
import { requireEventAccess } from "@/lib/auth/authorization";
import { AppError } from "@/lib/errors";
import { assertSameOrigin } from "@/lib/security/csrf";
import { faqService } from "@/lib/services/faq.service";
import { z } from "zod";

const createFAQSchema = z.object({
  eventId: z.string().cuid(),
  question: z.string().min(1).max(500),
  answer: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    assertSameOrigin(req);
    const body = await req.json();
    const validated = createFAQSchema.parse(body);
    await requireEventAccess(validated.eventId);

    const faq = await faqService.createFAQ(validated);

    return NextResponse.json(faq);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message ?? "Check the FAQ details and try again." }, { status: 400 });
    }
    if (error instanceof AppError) return NextResponse.json({ error: error.message }, { status: error.status });

    console.error("Failed to create FAQ:", error);
    return NextResponse.json(
      { error: "Failed to create FAQ" },
      { status: 500 }
    );
  }
}
