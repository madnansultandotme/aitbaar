import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CalendarDays, Clock, MapPin, ScanSearch } from "lucide-react";
import { PublicShell } from "@/components/public-shell";
import { PhaseBadge } from "@/components/public-event-card";
import { BackLink, Badge, ButtonLink, Card, formatDate, Notice } from "@/components/ui";
import { scheduleRangeText } from "@/lib/events/schedule";
import { eventPublicPath, organizerPath } from "@/lib/qr";
import { publicEventPhase } from "@/lib/public-pages";
import { getPublicEvent } from "@/server/services/organizer-profile.service";
import { getGuestRegistration } from "@/server/services/registration.service";
import { getCurrentParticipant } from "@/lib/auth/participant-session";
import { RegistrationCard } from "@/features/registration/registration-card";

type Props = { params: Promise<{ slug: string; eventSlug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await getPublicEvent((await params).eventSlug);
  if (!data) return { title: "Event not found" };
  return {
    title: `${data.event.name} · ${data.organizer.displayName}`,
    description: data.event.description?.slice(0, 160) ?? `${data.event.name}, hosted by ${data.organizer.displayName}.`,
  };
}

export default async function EventPublicPage({ params }: Props) {
  const { slug, eventSlug } = await params;
  const data = await getPublicEvent(eventSlug);
  if (!data) notFound();
  const { event, organizer } = data;

  // Old links keep working if the organizer changes their page address.
  if (organizer.slug !== slug) redirect(eventPublicPath(organizer.slug, event.slug));

  const phase = publicEventPhase(event);
  const multi = event.totalDays > 1;
  // A participant signed in to the certificate portal sees their own status instead of the Register button.
  const participant = await getCurrentParticipant();
  const mine = participant ? await getGuestRegistration(participant.id, event.id) : null;
  const guest = mine ? { status: mine.status, notGoingReason: mine.notGoingReason, registrationId: mine.registrationId, ticketName: event.registration.showTicketNames ? mine.ticketType.name : null } : null;
  const time = event.startTime ? `${event.startTime}${event.endTime ? ` – ${event.endTime}` : ""}` : null;

  return (
    <PublicShell width="max-w-3xl">
      <BackLink href={organizerPath(organizer.slug)}>All events by {organizer.displayName}</BackLink>

      <Card className="p-5 sm:p-6">
        <PhaseBadge event={event} />
        <h1 className="mt-3 text-3xl font-semibold tracking-tight break-words">{event.name}</h1>
        <p className="mt-1 text-sm text-muted">
          Hosted by{" "}
          <Link href={organizerPath(organizer.slug)} className="font-medium text-brand underline">
            {organizer.displayName}
          </Link>
        </p>

        <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
          <div className="flex items-start gap-2">
            <CalendarDays className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
            <div>
              <dt className="sr-only">Date</dt>
              <dd className="font-medium">
                {multi ? `${scheduleRangeText(event.startDate, event.endDate)} · ${event.totalDays} days` : formatDate(event.date)}
              </dd>
            </div>
          </div>
          {!multi && time && (
            <div className="flex items-start gap-2">
              <Clock className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
              <div>
                <dt className="sr-only">Time</dt>
                <dd className="font-medium">{time}</dd>
              </div>
            </div>
          )}
          {event.location && (
            <div className="flex items-start gap-2">
              <MapPin className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
              <div>
                <dt className="sr-only">Location</dt>
                <dd className="font-medium">{event.location}</dd>
              </div>
            </div>
          )}
        </dl>

        {event.description && <p className="mt-5 text-base whitespace-pre-line">{event.description}</p>}
      </Card>

      <RegistrationCard eventSlug={event.slug} eventName={event.name} registration={event.registration} guest={guest} />

      {multi && (
        <section aria-labelledby="schedule-heading" className="mt-8">
          <h2 id="schedule-heading" className="mb-3 text-lg font-semibold">Schedule</h2>
          <ol className="divide-y divide-line rounded-lg border border-line bg-white">
            {event.days.map((d) => (
              <li key={d.dayNumber} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                <span>
                  <span className="font-semibold">Day {d.dayNumber}</span>
                  {d.label && <span> · {d.label}</span>}
                  <span className="ml-3 text-muted">
                    {formatDate(d.date)}
                    {d.startTime ? ` · ${d.startTime}${d.endTime ? ` – ${d.endTime}` : ""}` : ""}
                  </span>
                </span>
                {d.attendanceStatus === "OPEN" && <Badge tone="ok">Check-in open</Badge>}
              </li>
            ))}
          </ol>
        </section>
      )}

      <section aria-labelledby="attend-heading" className="mt-8 space-y-3">
        <h2 id="attend-heading" className="text-lg font-semibold">Attending</h2>
        {phase === "CHECKIN_OPEN" ? (
          <Notice tone="ok">
            Check-in is open. Scan the QR code or use the check-in link shared at the event, then enter the email you registered with.
          </Notice>
        ) : phase === "COMPLETED" || phase === "PAST" ? (
          <Notice>Check-in for this event has ended.</Notice>
        ) : (
          <Notice>Check-in opens at the event. The organizer shares a QR code and link on site.</Notice>
        )}
        <p className="text-sm text-muted">Only registered guests whose place is confirmed can check in.</p>
      </section>

      {event.certificatesAvailable && (
        <section aria-labelledby="cert-heading" className="mt-8 space-y-3">
          <h2 id="cert-heading" className="text-lg font-semibold">Certificates</h2>
          <p className="text-sm text-muted">
            {multi
              ? [
                  event.dayCertificates ? "People whose attendance was recorded on a day can generate a certificate for that day." : "",
                  event.completionCertificate ? "People who attend enough days can also generate a completion certificate." : "",
                  "Registration alone is not enough.",
                ]
                  .filter(Boolean)
                  .join(" ")
              : "People whose attendance was recorded can generate their own certificate after the event. Registration alone is not enough."}
          </p>
          <ButtonLink variant="secondary" href="/certificates">Get my certificate</ButtonLink>
        </section>
      )}

      <p className="mt-10 border-t border-line pt-4 text-sm text-muted">
        <Link href="/verify" className="inline-flex items-center gap-1.5 font-medium text-brand underline">
          <ScanSearch className="size-4" aria-hidden /> Verify a certificate from this event
        </Link>
      </p>
    </PublicShell>
  );
}
