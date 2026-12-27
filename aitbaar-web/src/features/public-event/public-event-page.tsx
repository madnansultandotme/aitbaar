"use client";

import type { Event, EventDay, Speaker, EventFAQ } from "@/generated/prisma/client";
import type { SessionWithSpeakers } from "@/lib/services/session.service";
import { HeroSection } from "./hero-section";
import { StatsSection } from "./stats-section";
import { SpeakersSection } from "./speakers-section";
import { ScheduleSection } from "./schedule-section";
import { FAQSection } from "./faq-section";

interface DayWithSessions extends EventDay {
  sessions: SessionWithSpeakers[];
}

interface EventWithDetails extends Event {
  days: DayWithSessions[];
  speakers: Speaker[];
  faqs: EventFAQ[];
  _count: {
    registrations: number;
  };
}

interface PublicEventPageProps {
  event: EventWithDetails;
}

export function PublicEventPage({ event }: PublicEventPageProps) {
  return (
    <div className="min-h-screen bg-white">
      {/* Hero Section */}
      <HeroSection event={event} />

      {/* Stats Bar */}
      {event.showStats && (
        <StatsSection
          expectedAttendees={event.expectedAttendees}
          registeredCount={event._count.registrations}
          daysCount={event.days.length}
          speakersCount={event.speakers.length}
        />
      )}

      {/* Main Content */}
      <div className="container mx-auto max-w-6xl px-4 py-16 space-y-24">
        {/* Speakers */}
        {event.showSpeakers && event.speakers.length > 0 && (
          <SpeakersSection speakers={event.speakers} />
        )}

        {/* Schedule */}
        {event.showSchedule && event.days.some(d => d.sessions.length > 0) && (
          <ScheduleSection days={event.days} />
        )}

        {/* FAQ */}
        {event.showFAQ && event.faqs.length > 0 && (
          <FAQSection faqs={event.faqs} />
        )}
      </div>

      {/* Footer */}
      <footer className="border-t bg-surface/50 py-8">
        <div className="container mx-auto max-w-6xl px-4 text-center text-sm text-muted-foreground">
          <p>Built with ❤️ for Zeppelin Student Builders by Zeppelin Labs</p>
        </div>
      </footer>
    </div>
  );
}
