import { ReactNode } from "react";
import { notFound } from "next/navigation";
import { requirePageEventAccess } from "@/lib/auth/authorization";
import { db } from "@/lib/db/client";
import { EventNavigation } from "@/features/events/event-navigation";

interface EventLayoutProps {
  children: ReactNode;
  params: Promise<{ eventId: string }>;
}

export default async function EventLayout({ children, params }: EventLayoutProps) {
  const { eventId } = await params;
  
  try {
    await requirePageEventAccess(eventId);
  } catch {
    notFound();
  }

  const event = await db.event.findUnique({
    where: { id: eventId },
    select: { id: true, name: true },
  });

  if (!event) {
    notFound();
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-ink">{event.name}</h1>
      </div>
      <EventNavigation eventId={eventId} />
      {children}
    </div>
  );
}
