"use client";

import Link from "next/link";
import { MapPin, Calendar, Users, ChevronRight } from "lucide-react";
import type { NearbyEvent } from "@/lib/events/nearby";
import type { LocationPreferences } from "@/lib/geolocation";

interface Props {
  events: NearbyEvent[];
  location: LocationPreferences;
  currentRadius: number;
  currentSort: "nearest" | "soonest" | "best_match";
  unavailable?: boolean;
}

export function EventsGrid({ events, location, currentRadius, unavailable = false }: Props) {
  if (unavailable) {
    return (
      <div role="status" className="rounded-2xl border border-line bg-white p-8 text-center sm:p-12">
        <MapPin aria-hidden="true" className="mx-auto size-12 text-muted" />
        <h2 className="mt-4 text-xl font-bold text-ink">Events are temporarily unavailable</h2>
        <p className="mx-auto mt-2 max-w-lg text-muted">
          We couldn’t load nearby events right now. Please try again, or browse all events instead.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/" className="inline-flex min-h-11 items-center justify-center rounded-lg bg-brand px-5 font-medium text-white hover:bg-brand/90">
            Try again
          </Link>
          <Link href="/events" className="inline-flex min-h-11 items-center justify-center rounded-lg border border-line px-5 font-medium text-ink hover:bg-surface">
            Browse all events
          </Link>
        </div>
      </div>
    );
  }

  if (events.length === 0) {
    return (
      <div className="rounded-2xl border border-line bg-white p-12 text-center">
        <MapPin className="mx-auto size-16 text-muted" />
        <h3 className="mt-4 text-xl font-bold text-ink">No events found nearby</h3>
        <p className="mt-2 text-muted">
          We couldn&apos;t find any upcoming events within {currentRadius} km of{" "}
          {location.city || location.neighborhood || "your location"}.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href={`/?radius=50&lat=${location.latitude}&lng=${location.longitude}`}
            className="inline-flex items-center gap-2 rounded-lg border border-brand bg-brand/5 px-5 py-2.5 font-medium text-brand transition-colors hover:bg-brand/10"
          >
            Expand to 50 km
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-lg border border-line bg-white px-5 py-2.5 font-medium text-ink transition-colors hover:bg-surface"
          >
            Browse all events
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h2 className="text-2xl font-bold text-ink">
          {events.length} event{events.length !== 1 ? "s" : ""} near you
        </h2>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {events.map((event) => (
          <Link
            key={event.id}
            href={`/e/${event.slug}`}
            className="group rounded-xl border border-line bg-white p-5 shadow-sm transition-all hover:-translate-y-1 hover:border-brand/30 hover:shadow-md"
          >
            {/* Event image placeholder or hero */}
            {event.heroImage ? (
              <div className="mb-4 aspect-video overflow-hidden rounded-lg bg-surface">
                <img src={event.heroImage} alt={event.name} className="h-full w-full object-cover" />
              </div>
            ) : (
              <div className="mb-4 flex aspect-video items-center justify-center rounded-lg bg-brand/5">
                <Calendar className="size-12 text-brand" />
              </div>
            )}

            {/* Event details */}
            <div>
              <h3 className="mb-2 font-bold text-ink group-hover:text-brand">{event.name}</h3>

              <div className="space-y-1.5 text-sm text-muted">
                <div className="flex items-center gap-1.5">
                  <MapPin className="size-4 shrink-0" />
                  <span className="truncate">
                    {event.distanceKm.toFixed(1)} km away
                    {event.neighborhood && ` • ${event.neighborhood}`}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <Calendar className="size-4 shrink-0" />
                  <span>
                    {new Date(event.date).toLocaleDateString("en-US", {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                    })}
                    {event.startTime && ` at ${event.startTime}`}
                  </span>
                </div>

                {event.registrationCount !== undefined && event.registrationCount > 0 && (
                  <div className="flex items-center gap-1.5">
                    <Users className="size-4 shrink-0" />
                    <span>
                      {event.registrationCount} {event.registrationCount === 1 ? "person" : "people"} going
                    </span>
                  </div>
                )}
              </div>

              <div className="mt-4 flex items-center gap-1 text-sm font-medium text-brand group-hover:underline">
                View details
                <ChevronRight className="size-4" />
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
