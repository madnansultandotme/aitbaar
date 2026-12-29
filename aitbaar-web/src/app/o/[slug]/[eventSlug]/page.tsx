import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ScanSearch } from "lucide-react";
import { PublicShell } from "@/components/public-shell";
import { PhaseBadge } from "@/components/public-event-card";
import { BackLink, ButtonLink, Notice } from "@/components/ui";
import { eventPublicPath, organizerPath } from "@/lib/qr";
import { publicEventPhase } from "@/lib/public-pages";
import { getPublicEvent } from "@/server/services/organizer-profile.service";
import { getGuestRegistration } from "@/server/services/registration.service";
import { getCurrentParticipant } from "@/lib/auth/participant-session";
import { RegistrationCard } from "@/features/registration/registration-card";
import { HeroSection } from "@/features/public-event/hero-section";
import { StatsSection } from "@/features/public-event/stats-section";
import { SpeakersSection } from "@/features/public-event/speakers-section";
import { ScheduleSection } from "@/features/public-event/schedule-section";
import { FAQSection } from "@/features/public-event/faq-section";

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
  const participant = await getCurrentParticipant();
  const mine = participant ? await getGuestRegistration(participant.id, event.id) : null;
  const guest = mine
    ? {
        status: mine.status,
        notGoingReason: mine.notGoingReason,
        registrationId: mine.registrationId,
        ticketName: event.registration.showTicketNames ? mine.ticketType.name : null,
      }
    : null;

  return (
    <PublicShell width="max-w-6xl">
      <BackLink href={organizerPath(organizer.slug)}>All events by {organizer.displayName}</BackLink>
      <HeroSection event={event} />

      <div className="mx-auto max-w-4xl space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <PhaseBadge event={event} />
          <p className="text-sm text-muted">
            Hosted by{" "}
            <Link href={organizerPath(organizer.slug)} className="font-medium text-brand underline">
              {organizer.displayName}
            </Link>
          </p>
        </div>

        <RegistrationCard eventSlug={event.slug} eventName={event.name} registration={event.registration} guest={guest} />

        {event.showStats && (
          <StatsSection
            expectedAttendees={event.expectedAttendees}
            registeredCount={event._count.registrations}
            daysCount={event.totalDays}
            speakersCount={event.speakers.length}
          />
        )}

        <section aria-labelledby="attend-heading" className="space-y-3">
          <h2 id="attend-heading" className="text-xl font-semibold">Attending</h2>
          {phase === "CHECKIN_OPEN" ? (
            <Notice tone="ok">
              Check-in is open. Scan the QR code or use the check-in link shared at the event, then enter the email you registered with.
            </Notice>
          ) : phase === "CANCELLED" ? (
            <Notice tone="bad">This event has been cancelled. Check-in is closed.</Notice>
          ) : phase === "COMPLETED" || phase === "PAST" ? (
            <Notice>Check-in for this event has ended.</Notice>
          ) : (
            <Notice>Check-in opens at the event. The organizer shares a QR code and link on site.</Notice>
          )}
          <p className="text-sm text-muted">Only registered guests whose place is confirmed can check in.</p>
        </section>

        {event.showSpeakers && event.speakers.length > 0 && <SpeakersSection speakers={event.speakers} />}

        {event.showSchedule && (multi || event.days.some((day) => day.sessions.length > 0)) && (
          <ScheduleSection days={event.days} />
        )}

        {event.showFAQ && event.faqs.length > 0 && <FAQSection faqs={event.faqs} />}

        {event.certificatesAvailable && (
          <section aria-labelledby="cert-heading" className="space-y-3 border-t border-line pt-6">
            <h2 id="cert-heading" className="text-xl font-semibold">Certificates</h2>
            <p className="text-sm text-muted">
              {multi
                ? [
                    event.dayCertificates ? "People whose attendance was recorded on a day can generate a certificate for that day." : "",
                    event.completionCertificate ? "People who attend enough days can also generate a completion certificate." : "",
                    "Registration alone is not enough.",
                  ].filter(Boolean).join(" ")
                : "People whose attendance was recorded can generate their own certificate after the event. Registration alone is not enough."}
            </p>
            <ButtonLink variant="secondary" href="/certificates">Get my certificate</ButtonLink>
          </section>
        )}

        <p className="border-t border-line pt-4 text-sm text-muted">
          <Link href="/verify" className="inline-flex items-center gap-1.5 font-medium text-brand underline">
            <ScanSearch className="size-4" aria-hidden /> Verify a certificate from this event
          </Link>
        </p>
      </div>
    </PublicShell>
  );
}
