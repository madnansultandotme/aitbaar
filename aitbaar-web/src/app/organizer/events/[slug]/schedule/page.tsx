import { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@/lib/auth/auth";
import { db } from "@/lib/db/client";
import { ScheduleManager } from "@/features/organizer/schedule/schedule-manager";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const event = await db.event.findUnique({
    where: { slug },
    select: { name: true },
  });

  return {
    title: event ? `Schedule - ${event.name}` : "Schedule",
  };
}

export default async function SchedulePage({ params }: PageProps) {
  const { slug } = await params;
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    redirect("/login");
  }

  const event = await db.event.findUnique({
    where: { slug },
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

  if (!event) {
    notFound();
  }

  // Only event creator or admin can manage schedule
  if (event.createdById !== session.user.id && session.user.role !== "ADMIN") {
    notFound();
  }

  return <ScheduleManager event={event} days={event.days} speakers={event.speakers} />;
}
