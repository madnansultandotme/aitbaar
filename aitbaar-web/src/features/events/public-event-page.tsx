import Link from "next/link";
import { Calendar, MapPin, Users, Clock, BadgeCheck } from "lucide-react";
import { SiteHeader } from "@/components/site/site-header";
import { SiteFooter } from "@/components/site/site-footer";
import { ShareButton } from "./share-button";
import { Notice } from "@/components/ui";
import type { EventCategory, EventStatus, SessionType } from "@/generated/prisma/client";
import { EVENT_CATEGORY_LABEL } from "@/lib/events/categories";

interface PublicEventPageEvent {
  id: string;
  name: string;
  description: string | null;
  date: Date;
  startTime: string | null;
  endTime: string | null;
  location: string | null;
  city: string | null;
  neighborhood: string | null;
  status: EventStatus;
  category: EventCategory;
  showStats: boolean;
  showSpeakers: boolean;
  showSchedule: boolean;
  showFAQ: boolean;
  registrationEnabled: boolean;
  registrationCapacity: number | null;
  waitlistEnabled: boolean;
  heroImage: string | null;
  createdBy: {
    name: string;
    organizerProfile: { displayName: string; slug: string; isVerified: boolean } | null;
  };
  ticketTypes: Array<{ id: string; name: string; description: string | null; capacity: number | null }>;
  speakers: Array<{ id: string; name: string; title: string | null; organization: string | null; photoUrl: string | null }>;
  days: Array<{ id: string; dayNumber: number; date: Date; label: string | null }>;
  sessions: Array<{
    id: string;
    dayId: string;
    type: SessionType;
    title: string;
    description: string | null;
    startTime: string;
    endTime: string;
    location: string | null;
    speakers: Array<{ id: string; speaker: { name: string } }>;
  }>;
  faqs: Array<{ id: string; question: string; answer: string }>;
}

interface PublicEventPageProps {
  event: PublicEventPageEvent;
  registrationCount: number;
}

export function PublicEventPage({ event, registrationCount }: PublicEventPageProps) {
  const eventDate = new Date(event.date);
  const isMultiDay = event.days.length > 1;
  const organizerName = event.createdBy.organizerProfile?.displayName || event.createdBy.name;
  const organizerSlug = event.createdBy.organizerProfile?.slug;
  const isVerified = event.createdBy.organizerProfile?.isVerified;

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <SiteHeader />

      <main id="main-content" className="flex-1">
        {/* Hero section */}
        <section className="border-b border-line bg-surface">
          <div className="mx-auto max-w-6xl px-4 py-12">
            <div className="grid gap-8 lg:grid-cols-[1fr_400px]">
              {/* Left: Event details */}
              <div>
                <div className="mb-4">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-brand bg-brand/5 px-3 py-1 text-xs font-semibold text-brand">
                    <Calendar className="size-3" />
                    {event.status === "PUBLISHED" && "Upcoming Event"}
                    {event.status === "ATTENDANCE_OPEN" && "Check-in Open"}
                    {event.status === "ONGOING" && "Happening Now"}
                    {event.status === "COMPLETED" && "Past Event"}
                    {event.status === "CANCELLED" && "Cancelled"}
                  </span>
                </div>

                <span className="mb-3 inline-flex rounded-full bg-brand/5 px-3 py-1 text-xs font-semibold text-brand">
                  {EVENT_CATEGORY_LABEL[event.category]}
                </span>
                <h1 className="mb-4 text-4xl font-bold text-ink lg:text-5xl">{event.name}</h1>

                {event.description && <p className="mb-6 text-lg leading-relaxed text-muted">{event.description}</p>}

                {/* Key info */}
                <div className="space-y-3 text-muted">
                  <div className="flex items-start gap-3">
                    <Calendar className="mt-0.5 size-5 shrink-0 text-brand" />
                    <div>
                      <p className="font-semibold text-ink">
                        {eventDate.toLocaleDateString("en-US", {
                          weekday: "long",
                          year: "numeric",
                          month: "long",
                          day: "numeric",
                        })}
                      </p>
                      {event.startTime && (
                        <p className="text-sm">
                          {event.startTime}
                          {event.endTime && ` - ${event.endTime}`}
                        </p>
                      )}
                      {isMultiDay && <p className="mt-1 text-sm font-medium">{event.days.length}-day event</p>}
                    </div>
                  </div>

                  {event.location && (
                    <div className="flex items-start gap-3">
                      <MapPin className="mt-0.5 size-5 shrink-0 text-brand" />
                      <div>
                        <p className="font-semibold text-ink">{event.location}</p>
                        {event.neighborhood && event.city && (
                          <p className="text-sm">
                            {event.neighborhood}, {event.city}
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {event.status !== "CANCELLED" && event.showStats && registrationCount > 0 && (
                    <div className="flex items-center gap-3">
                      <Users className="size-5 shrink-0 text-brand" />
                      <p>
                        <span className="font-semibold text-ink">{registrationCount}</span>{" "}
                        {registrationCount === 1 ? "person" : "people"} registered
                      </p>
                    </div>
                  )}

                  {/* Organizer */}
                  <div className="flex items-center gap-3 pt-3">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-bold text-white">
                      {organizerName.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <p className="text-sm text-muted">Organized by</p>
                      {organizerSlug ? (
                        <Link href={`/o/${organizerSlug}`} className="flex items-center gap-1.5 font-semibold text-ink hover:text-brand">
                          {organizerName}
                          {isVerified && <BadgeCheck className="size-4 text-brand" />}
                        </Link>
                      ) : (
                        <p className="font-semibold text-ink">{organizerName}</p>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Right: Registration card */}
              <div className="lg:sticky lg:top-4 lg:self-start">
                <div className="rounded-2xl border border-line bg-white p-6 shadow-sm">
                  {event.heroImage && (
                    <div className="mb-5 overflow-hidden rounded-lg">
                      <img src={event.heroImage} alt={event.name} className="aspect-video w-full object-cover" />
                    </div>
                  )}

                  {event.status === "CANCELLED" ? (
                    <Notice tone="bad">This event has been cancelled by the organizer. Registration and check-in are closed.</Notice>
                  ) : event.registrationEnabled ? (
                    <>
                      <h3 className="mb-4 text-lg font-bold text-ink">Register for this event</h3>

                      {event.registrationCapacity && registrationCount >= event.registrationCapacity ? (
                        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                          <p className="font-semibold">Event is full</p>
                          {event.waitlistEnabled && <p className="mt-1">Join the waitlist below</p>}
                        </div>
                      ) : null}

                      {event.ticketTypes.length > 0 ? (
                        <div className="mb-4 space-y-2">
                          {event.ticketTypes.map((ticket) => {
                            const soldOut = ticket.capacity && registrationCount >= ticket.capacity;
                            return (
                              <div
                                key={ticket.id}
                                className="rounded-lg border border-line bg-surface/50 p-4"
                              >
                                <div className="flex items-start justify-between">
                                  <div>
                                    <p className="font-semibold text-ink">{ticket.name}</p>
                                    {ticket.description && <p className="mt-1 text-sm text-muted">{ticket.description}</p>}
                                  </div>
                                  {soldOut && (
                                    <span className="rounded bg-muted px-2 py-1 text-xs font-semibold text-white">
                                      Sold Out
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : null}

                      <Link
                        href={`/events/${event.id}/register`}
                        className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand px-6 py-3.5 font-semibold text-white transition-colors hover:bg-brand/90"
                      >
                        Register now
                      </Link>

                      <p className="mt-3 text-center text-xs text-muted">Free to register • Sign in required</p>
                    </>
                  ) : (
                    <div className="text-center">
                      <p className="mb-4 text-sm text-muted">Registration is not available for this event</p>
                      <ShareButton />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Speakers */}
        {event.showSpeakers && event.speakers.length > 0 && (
          <section className="border-b border-line bg-white py-12">
            <div className="mx-auto max-w-6xl px-4">
              <h2 className="mb-8 text-3xl font-bold text-ink">Speakers</h2>
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {event.speakers.map((speaker) => (
                  <div key={speaker.id} className="flex gap-4">
                    {speaker.photoUrl ? (
                      <img
                        src={speaker.photoUrl}
                        alt={speaker.name}
                        className="size-16 shrink-0 rounded-full object-cover"
                      />
                    ) : (
                      <div className="flex size-16 shrink-0 items-center justify-center rounded-full bg-brand text-xl font-bold text-white">
                        {speaker.name.charAt(0)}
                      </div>
                    )}
                    <div>
                      <h3 className="font-bold text-ink">{speaker.name}</h3>
                      {speaker.title && <p className="text-sm text-muted">{speaker.title}</p>}
                      {speaker.organization && <p className="text-sm text-muted">{speaker.organization}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Schedule */}
        {event.showSchedule && event.sessions.length > 0 && (
          <section className="border-b border-line bg-surface py-12">
            <div className="mx-auto max-w-6xl px-4">
              <h2 className="mb-8 text-3xl font-bold text-ink">Schedule</h2>
              <div className="space-y-6">
                {isMultiDay ? (
                  // Group sessions by day
                  event.days.map((day) => {
                    const daySessions = event.sessions.filter((session) => session.dayId === day.id);
                    if (daySessions.length === 0) return null;

                    return (
                      <div key={day.id}>
                        <h3 className="mb-4 text-xl font-bold text-ink">
                          Day {day.dayNumber}: {day.label || new Date(day.date).toLocaleDateString()}
                        </h3>
                        <div className="space-y-3">
                          {daySessions.map((session) => (
                            <SessionCard key={session.id} session={session} />
                          ))}
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="space-y-3">
                    {event.sessions.map((session) => (
                      <SessionCard key={session.id} session={session} />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* FAQs */}
        {event.showFAQ && event.faqs.length > 0 && (
          <section className="border-b border-line bg-white py-12">
            <div className="mx-auto max-w-4xl px-4">
              <h2 className="mb-8 text-3xl font-bold text-ink">Frequently Asked Questions</h2>
              <div className="space-y-4">
                {event.faqs.map((faq) => (
                  <details key={faq.id} className="group rounded-lg border border-line bg-surface/50 p-5">
                    <summary className="cursor-pointer list-none font-semibold text-ink group-open:mb-3">
                      {faq.question}
                    </summary>
                    <p className="text-muted">{faq.answer}</p>
                  </details>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* CTA */}
        {event.status !== "CANCELLED" && event.registrationEnabled && (
          <section className="bg-surface py-12">
            <div className="mx-auto max-w-4xl px-4 text-center">
              <h2 className="mb-4 text-3xl font-bold text-ink">Ready to join?</h2>
              <p className="mb-6 text-lg text-muted">
                Register now to secure your spot and earn a verifiable certificate upon attendance.
              </p>
              <Link
                href={`/events/${event.id}/register`}
                className="inline-flex items-center gap-2 rounded-lg bg-brand px-8 py-4 text-lg font-semibold text-white transition-colors hover:bg-brand/90"
              >
                Register for {event.name}
              </Link>
            </div>
          </section>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}

function SessionCard({ session }: { session: PublicEventPageEvent["sessions"][number] }) {
  return (
    <div className="rounded-lg border border-line bg-white p-5">
      <div className="flex gap-4">
        <div className="shrink-0">
          <Clock className="size-5 text-brand" />
          <p className="mt-1 text-sm font-semibold text-ink">
            {session.startTime}
            {session.endTime && ` - ${session.endTime}`}
          </p>
        </div>
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex items-center gap-2">
            <span className="rounded bg-brand/10 px-2 py-0.5 text-xs font-semibold text-brand">
              {session.type.replace("_", " ")}
            </span>
          </div>
          <h4 className="mb-1 font-bold text-ink">{session.title}</h4>
          {session.description && <p className="mb-2 text-sm text-muted">{session.description}</p>}
          {session.location && (
            <p className="flex items-center gap-1 text-sm text-muted">
              <MapPin className="size-3.5" />
              {session.location}
            </p>
          )}
          {session.speakers.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {session.speakers.map((sp) => (
                <span key={sp.id} className="text-sm text-muted">
                  {sp.speaker.name}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
