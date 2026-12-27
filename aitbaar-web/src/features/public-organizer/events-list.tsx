"use client";

import { useState } from "react";
import { PublicEventCard } from "@/components/public-event-card";
import { EmptyState } from "@/components/ui";
import { EventFilterTabs, type EventFilter } from "./event-filter-tabs";
import type { AttendanceState, EventStatus } from "@/generated/prisma/client";

interface Event {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  date: Date;
  startTime: string | null;
  endTime: string | null;
  location: string | null;
  status: EventStatus;
  attendanceStatus: AttendanceState;
  certificateEnabled: boolean;
  startDate: Date;
  endDate: Date;
  totalDays: number;
}

interface EventsListProps {
  events: Event[];
  organizerSlug: string;
}

export function EventsList({ events, organizerSlug }: EventsListProps) {
  const [filter, setFilter] = useState<EventFilter>("all");

  const now = new Date();
  const upcomingEvents = events.filter((e) => e.endDate >= now);
  const pastEvents = events.filter((e) => e.endDate < now);

  const filteredEvents =
    filter === "upcoming"
      ? upcomingEvents
      : filter === "past"
      ? pastEvents
      : events;

  const counts = {
    all: events.length,
    upcoming: upcomingEvents.length,
    past: pastEvents.length,
  };

  return (
    <div>
      <EventFilterTabs onFilterChange={setFilter} counts={counts} />

      <div className="mt-6">
        {filteredEvents.length === 0 ? (
          <EmptyState
            title={
              filter === "upcoming"
                ? "No upcoming events scheduled"
                : filter === "past"
                ? "No past events"
                : "No events found"
            }
            description={
              filter === "upcoming"
                ? "Switch to All or Past to view published events."
                : filter === "past"
                ? "Past events will appear here once they're completed."
                : "Events will appear here once published."
            }
          />
        ) : (
          <ul className="space-y-4">
            {filteredEvents.map((event) => (
              <li key={event.id}>
                <PublicEventCard
                  organizerSlug={organizerSlug}
                  event={event}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
