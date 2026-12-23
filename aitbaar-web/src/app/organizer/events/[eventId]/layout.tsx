import { notFound } from "next/navigation";
import { ExternalLink, QrCode } from "lucide-react";
import { requirePageEventAccess } from "@/lib/auth/authorization";
import { getEvent } from "@/server/services/event.service";
import { ensureOrganizerProfile } from "@/server/services/organizer-profile.service";
import { eventPublicPath } from "@/lib/qr";
import { PUBLIC_EVENT_STATUSES } from "@/lib/public-pages";
import { BackLink, ButtonLink, formatDate } from "@/components/ui";
import { EventStatusBadge } from "@/features/events/status-badge";
import { EventTabs } from "@/features/events/tabs";

export default async function EventLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  const user = await requirePageEventAccess(eventId);
  const event = await getEvent(user, eventId).catch(() => null);
  if (!event) notFound();
  const profile = await ensureOrganizerProfile(user);
  const publicLive = PUBLIC_EVENT_STATUSES.includes(event.status);
  return (
    <>
      <div className="mb-4">
        <BackLink href="/organizer/events">All events</BackLink>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-semibold tracking-tight">{event.name}</h1>
              <EventStatusBadge status={event.status} />
            </div>
            <p className="mt-1 text-sm text-muted">
              {formatDate(event.date)}
              {event.location ? ` · ${event.location}` : ""}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {publicLive && (
              <ButtonLink variant="secondary" href={eventPublicPath(profile.slug, event.slug)} target="_blank" rel="noreferrer">
                <ExternalLink className="size-4" aria-hidden /> Public page
              </ButtonLink>
            )}
            <ButtonLink variant="secondary" href={`/organizer/events/${eventId}/checkin`}>
              <QrCode className="size-4" aria-hidden /> Check-in screen
            </ButtonLink>
          </div>
        </div>
      </div>
      <EventTabs eventId={eventId} />
      <div className="pt-6">{children}</div>
    </>
  );
}
