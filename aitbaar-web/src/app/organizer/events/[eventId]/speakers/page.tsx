import { Metadata } from "next";
import { requirePageEventAccess } from "@/lib/auth/authorization";
import { db } from "@/lib/db/client";
import { SpeakersManager } from "@/features/organizer/speakers/speakers-manager";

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
    title: event ? `Speakers - ${event.name}` : "Speakers",
  };
}

export default async function SpeakersPage({ params }: PageProps) {
  const { eventId } = await params;
  const user = await requirePageEventAccess(eventId);

  const event = await db.event.findUniqueOrThrow({
    where: { id: eventId },
    include: {
      speakers: {
        orderBy: { position: "asc" },
      },
    },
  });

  return <SpeakersManager event={event} speakers={event.speakers} />;
}
