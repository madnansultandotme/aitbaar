"use client";

import { useState } from "react";
import { PublicEventCard } from "@/components/public-event-card";
import { EmptyState } from "@/components/ui";
import { EventFilterTabs, type EventFilter } from "./event-filter-tabs";
import type { AttendanceState, EventCategory, EventStatus } from "@/generated/prisma/client";

interface Event {
  id: string;
  name: string;
  category: EventCategory;
  slug: string;
  description: string | null;
  date: string;
  startTime: string | null;
  endTime: string | null;
  location: string | null;
  status: EventStatus;
  attendanceStatus: AttendanceState;
  certificateEnabled: boolean;
  startDate: string;
  endDate: string;
  totalDays: number;
}

interface EventsListProps {
  events: Event[];
  organizerSlug: string;
}

export function EventsList({ events, organizerSlug }: EventsListProps) {
  const [filter, setFilter] = useState<EventFilter>("all");

  const now = new Date();
  
  // Convert serialized events back to Date objects for filtering
  const eventsWithDates = events.map((e) => ({
    ...e,
    date: new Date(e.date),
    startDate: new Date(e.startDate),
    endDate: new Date(e.endDate),
  }));

  const upcomingEvents = eventsWithDates.filter((e) => e.endDate >= now);
  const pastEvents = eventsWithDates.filter((e) => e.endDate < now);

  const filteredEvents =
    filter === "upcoming"
      ? upcomingEvents
      : filter === "past"
      ? pastEvents
      : eventsWithDates;

  const counts = {
    all: eventsWithDates.length,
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
