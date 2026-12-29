import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db/client";
import { isOwnerInactive, OWNER_STATE_SELECT } from "@/lib/auth/account-state";
import { PublicEventPage } from "@/features/events/public-event-page";
import { EVENT_CATEGORY_LABEL } from "@/lib/events/categories";

interface Props {
  params: Promise<{ slug: string }>;
}

async function getEventBySlug(slug: string) {
  const event = await db.event.findUnique({
    where: { slug, visibility: "public" },
    include: {
      createdBy: {
        select: {
          name: true,
          role: true,
          ...OWNER_STATE_SELECT,
          organizerProfile: {
            select: {
              displayName: true,
              slug: true,
              isVerified: true,
            },
          },
        },
      },
      speakers: {
        orderBy: { position: "asc" },
      },
      sessions: {
        include: {
          day: true,
          speakers: {
            include: {
              speaker: true,
            },
          },
        },
        orderBy: { position: "asc" },
      },
      faqs: {
        orderBy: { position: "asc" },
      },
      days: {
        orderBy: { dayNumber: "asc" },
      },
      ticketTypes: {
        where: { hiddenAt: null },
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

  if (
    !event ||
    !event.publicPageEnabled ||
    event.status === "DRAFT" ||
    event.createdBy.role !== "HOST" ||
    isOwnerInactive(event.createdBy)
  ) {
    return null;
  }

  return event;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const event = await getEventBySlug(slug);

  if (!event) {
    return {
      title: "Event Not Found",
    };
  }

  const url = `${process.env.NEXT_PUBLIC_APP_URL}/e/${event.slug}`;
  const organizerName = event.createdBy.organizerProfile?.displayName || event.createdBy.name;

  return {
    title: `${event.name} | Aitbaar`,
    description: event.description || `Join ${event.name} hosted by ${organizerName}`,
    openGraph: {
      title: event.name,
      description: event.description || undefined,
      url,
      siteName: "Aitbaar",
      type: "website",
      images: event.heroImage
        ? [
            {
              url: event.heroImage,
              width: 1200,
              height: 630,
              alt: event.name,
            },
          ]
        : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: event.name,
      description: event.description || undefined,
      images: event.heroImage ? [event.heroImage] : undefined,
    },
    alternates: {
      canonical: url,
    },
  };
}

export default async function EventDetailPage({ params }: Props) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);

  if (!event) {
    notFound();
  }

  // JSON-LD structured data for Event schema
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: event.name,
    description: event.description,
    startDate: event.date.toISOString(),
    endDate: event.endTime
      ? new Date(`${event.date.toISOString().split("T")[0]}T${event.endTime}`).toISOString()
      : undefined,
    eventStatus: event.status === "CANCELLED"
      ? "https://schema.org/EventCancelled"
      : event.status === "COMPLETED"
        ? "https://schema.org/EventCompleted"
        : "https://schema.org/EventScheduled",
    category: EVENT_CATEGORY_LABEL[event.category],
    eventAttendanceMode:
      event.location && event.location.toLowerCase().includes("online")
        ? "https://schema.org/OnlineEventAttendanceMode"
        : "https://schema.org/OfflineEventAttendanceMode",
    location: event.location
      ? {
          "@type": event.location.toLowerCase().includes("online") ? "VirtualLocation" : "Place",
          name: event.location,
          ...(event.latitude &&
            event.longitude && {
              geo: {
                "@type": "GeoCoordinates",
                latitude: event.latitude,
                longitude: event.longitude,
              },
            }),
        }
      : undefined,
    image: event.heroImage ? [event.heroImage] : undefined,
    organizer: {
      "@type": "Organization",
      name: event.createdBy.organizerProfile?.displayName || event.createdBy.name,
      url: event.createdBy.organizerProfile
        ? `${process.env.NEXT_PUBLIC_APP_URL}/o/${event.createdBy.organizerProfile.slug}`
        : undefined,
    },
    offers:
      event.ticketTypes.length > 0
        ? event.ticketTypes.map((ticket) => ({
            "@type": "Offer",
            name: ticket.name,
            price: 0,
            priceCurrency: "USD",
            availability: "https://schema.org/InStock",
            url: `${process.env.NEXT_PUBLIC_APP_URL}/e/${event.slug}`,
          }))
        : undefined,
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PublicEventPage event={event} registrationCount={event._count.registrations} />
    </>
  );
}
