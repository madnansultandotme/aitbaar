import { Metadata } from "next";
import { requirePageEventAccess } from "@/lib/auth/authorization";
import { db } from "@/lib/db/client";
import { ScheduleManager } from "@/features/organizer/schedule/schedule-manager";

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
    title: event ? `Schedule - ${event.name}` : "Schedule",
  };
}

export default async function SchedulePage({ params }: PageProps) {
  const { eventId } = await params;
  const user = await requirePageEventAccess(eventId);

  const event = await db.event.findUniqueOrThrow({
    where: { id: eventId },
    include: {
      days: {
        orderBy: { dayNumber: "asc" },
        include: {
          sessions: {
            orderBy: { position: "asc" },
            include: {
              speakers: {
                include: {
                  speaker: {
                    select: {
                      id: true,
                      name: true,
                      title: true,
                      organization: true,
                      photoUrl: true,
                    },
                  },
                },
              },
            },
          },
        },
      },
      speakers: {
        orderBy: { position: "asc" },
      },
    },
  });

  return <ScheduleManager event={event} days={event.days} speakers={event.speakers} />;
}
