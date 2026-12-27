import { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db/client";
import { PublicEventPage } from "@/features/public-event/public-event-page";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const event = await db.event.findUnique({
    where: { slug },
    select: { 
      name: true, 
      description: true,
      heroImage: true,
    },
  });

  if (!event) {
    return { title: "Event Not Found" };
  }

  return {
    title: event.name,
    description: event.description || undefined,
    openGraph: {
      title: event.name,
      description: event.description || undefined,
      images: event.heroImage ? [event.heroImage] : undefined,
    },
  };
}

export default async function EventPage({ params }: PageProps) {
  const { slug } = await params;
  
  const event = await db.event.findUnique({
    where: { slug },
    include: {
      days: {
        orderBy: { dayNumber: "asc" },
        include: {
          sessions: {
            orderBy: [{ startTime: "asc" }, { position: "asc" }],
            include: {
              speakers: {
                include: {
                  speaker: true,
                },
              },
            },
          },
        },
      },
      speakers: {
        orderBy: { position: "asc" },
      },
      faqs: {
        orderBy: { position: "asc" },
      },
      _count: {
        select: {
          registrations: {
            where: { status: "GOING" },
          },
        },
      },
    },
  });

  if (!event) {
    notFound();
  }

  // Check if public page is enabled
  if (!event.publicPageEnabled) {
    notFound();
  }

  return <PublicEventPage event={event} />;
}
