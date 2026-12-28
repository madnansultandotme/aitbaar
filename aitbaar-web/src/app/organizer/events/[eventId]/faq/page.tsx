import { Metadata } from "next";
import { requirePageEventAccess } from "@/lib/auth/authorization";
import { db } from "@/lib/db/client";
import { FAQManager } from "@/features/organizer/faq/faq-manager";

interface PageProps {
  params: Promise<{ eventId: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { eventId } = await params;
  const event = await db.event.findUnique({
    where: { id: eventId },
    select: { name: true },
  });

  return {
    title: event ? `FAQ - ${event.name}` : "FAQ",
  };
}

export default async function FAQPage({ params }: PageProps) {
  const { eventId } = await params;
  const user = await requirePageEventAccess(eventId);

  const event = await db.event.findUniqueOrThrow({
    where: { id: eventId },
    include: {
      faqs: {
        orderBy: { position: "asc" },
      },
    },
  });

  return <FAQManager event={event} faqs={event.faqs} />;
}
