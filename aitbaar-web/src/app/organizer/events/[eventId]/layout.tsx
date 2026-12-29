import { ReactNode } from "react";
import { notFound } from "next/navigation";
import { CalendarDays, ExternalLink, MapPin, Monitor } from "lucide-react";
import { requirePageEventAccess } from "@/lib/auth/authorization";
import { db } from "@/lib/db/client";
import { ensureOrganizerProfile } from "@/server/services/organizer-profile.service";
import { eventPublicPath } from "@/lib/qr";
import { PUBLIC_EVENT_STATUSES } from "@/lib/public-pages";
import { BackLink, Badge, ButtonLink, formatDate } from "@/components/ui";
import { EventCover } from "@/components/visual";
import { EventStatusBadge } from "@/features/events/status-badge";
import { EventNavigation } from "@/features/events/event-navigation";

interface EventLayoutProps {
  children: ReactNode;
  params: Promise<{ eventId: string }>;
}

export default async function EventLayout({ children, params }: EventLayoutProps) {
  const { eventId } = await params;

  let user;
  try {
    user = await requirePageEventAccess(eventId);
  } catch {
    notFound();
  }

  const [event, profile, pendingCount] = await Promise.all([
    db.event.findUnique({
      where: { id: eventId },
      select: {
        id: true,
        name: true,
        slug: true,
        date: true,
        location: true,
        city: true,
        category: true,
        status: true,
        attendanceStatus: true,
        heroImage: true,
        _count: {
          select: {
            days: true,
            registrations: { where: { status: "GOING" } },
          },
        },
      },
    }),
    ensureOrganizerProfile(user),
    db.registration.count({ where: { eventId, status: "PENDING" } }),
  ]);

  if (!event) {
    notFound();
  }

  const isPublic = PUBLIC_EVENT_STATUSES.includes(event.status);
  const locationText = event.location || event.city;

  return (
    <div>
      <BackLink href="/organizer/events">All events</BackLink>

      <header className="mb-5 flex flex-col gap-4 rounded-xl border border-line bg-white p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex min-w-0 items-start gap-3.5 sm:items-center">
          <div className="hidden w-20 shrink-0 overflow-hidden rounded-lg border border-line sm:block">
            <EventCover
              src={event.heroImage}
              category={event.category}
              date={event.date}
              aspect="aspect-[4/3]"
            />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <EventStatusBadge status={event.status} />
              {event.attendanceStatus === "OPEN" && event.status !== "ATTENDANCE_OPEN" && (
                <Badge tone="ok" pulse>Check-in open</Badge>
              )}
              {event._count.days > 1 && (
                <Badge tone="neutral">{event._count.days} days</Badge>
              )}
            </div>
            <h1 className="mt-1.5 truncate text-xl font-bold tracking-tight text-ink sm:text-2xl">
              {event.name}
            </h1>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted sm:text-sm">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="size-3.5 shrink-0 text-brand" aria-hidden />
                {formatDate(event.date)}
              </span>
              {locationText && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="size-3.5 shrink-0 text-brand" aria-hidden />
                  <span className="truncate max-w-60">{locationText}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {isPublic && (
            <ButtonLink
              variant="secondary"
              href={eventPublicPath(profile.slug, event.slug)}
              target="_blank"
              rel="noreferrer"
            >
              <ExternalLink className="size-4" aria-hidden />
              Public page
            </ButtonLink>
          )}
          <ButtonLink href={`/organizer/events/${event.id}/checkin`}>
            <Monitor className="size-4" aria-hidden />
            Check-in QR
          </ButtonLink>
        </div>
      </header>

      <EventNavigation
        eventId={eventId}
        counts={{
          participants: event._count.registrations,
          pending: pendingCount,
        }}
      />
      {children}
    </div>
  );
}
