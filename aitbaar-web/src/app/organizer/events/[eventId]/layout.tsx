import Link from "next/link";
import { ReactNode } from "react";
import { notFound } from "next/navigation";
import { CalendarDays, ChevronRight, ExternalLink, MapPin, Monitor } from "lucide-react";
import { requirePageEventAccess } from "@/lib/auth/authorization";
import { db } from "@/lib/db/client";
import { ensureOrganizerProfile } from "@/server/services/organizer-profile.service";
import { eventPublicPath } from "@/lib/qr";
import { PUBLIC_EVENT_STATUSES } from "@/lib/public-pages";
import { Badge, ButtonLink, formatDate } from "@/components/ui";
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
  const basePath = `/organizer/events/${event.id}`;

  // Adaptive single primary action derived strictly from real event state
  const primaryAction =
    event.attendanceStatus === "OPEN" || event.status === "ATTENDANCE_OPEN"
      ? { label: "Manage check-in", href: `${basePath}/attendance` }
      : pendingCount > 0
        ? { label: `Review ${pendingCount} pending`, href: `${basePath}/participants?tab=pending` }
        : event.status === "DRAFT"
          ? { label: "Continue setup", href: `${basePath}/settings` }
          : event.status === "COMPLETED"
            ? { label: "Manage certificates", href: `${basePath}/certificate` }
            : { label: "Manage attendees", href: `${basePath}/participants` };

  return (
    <div>
      {/* Purposeful breadcrumb showing exact organizer context */}
      <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-1.5 text-xs font-medium text-muted">
        <Link href="/organizer" className="text-brand underline decoration-brand/30 underline-offset-4 transition-colors hover:decoration-brand">Organizer</Link>
        <ChevronRight className="size-3.5 shrink-0 text-muted/60" aria-hidden />
        <Link href="/organizer/events" className="text-brand underline decoration-brand/30 underline-offset-4 transition-colors hover:decoration-brand">Events</Link>
        <ChevronRight className="size-3.5 shrink-0 text-muted/60" aria-hidden />
        <span className="truncate font-semibold text-ink">{event.name}</span>
      </nav>

      <header className="mb-5 flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3.5 sm:items-center">
          <div className="hidden w-16 shrink-0 overflow-hidden rounded-lg border border-line sm:block">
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
            <h1 className="mt-1 truncate text-xl font-bold tracking-tight text-ink sm:text-2xl">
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
                  <span className="max-w-60 truncate">{locationText}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <ButtonLink variant="secondary" href={`${basePath}/checkin`}>
            <Monitor className="size-4" aria-hidden /> QR
          </ButtonLink>
          {isPublic && (
            <ButtonLink
              variant="secondary"
              href={eventPublicPath(profile.slug, event.slug)}
              target="_blank"
              rel="noreferrer"
              aria-label="Open public event page"
            >
              <ExternalLink className="size-4" aria-hidden />
              <span className="hidden sm:inline">Public page</span>
            </ButtonLink>
          )}
          <ButtonLink href={primaryAction.href}>
            {primaryAction.label}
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
