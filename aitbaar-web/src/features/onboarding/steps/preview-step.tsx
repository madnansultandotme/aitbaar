"use client";

import { useState, useEffect } from "react";
import { MapPin, Calendar, Users, Loader2, ChevronRight } from "lucide-react";
import Link from "next/link";
import { fetchNearbyEvents } from "../api";

interface Props {
  location: {
    latitude: number;
    longitude: number;
    city?: string;
    neighborhood?: string;
  };
  onNext: () => void;
}

interface EventPreview {
  id: string;
  name: string;
  slug: string;
  date: Date;
  location: string | null;
  neighborhood: string | null;
  distanceKm: number;
  registrationCount?: number;
}

export function PreviewStep({ location, onNext }: Props) {
  const [events, setEvents] = useState<EventPreview[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadEvents() {
      try {
        const nearby = await fetchNearbyEvents({
          latitude: location.latitude,
          longitude: location.longitude,
          radiusKm: 15,
          limit: 6,
        });
        setEvents(nearby);
      } catch (error) {
        console.error("Failed to load events:", error);
      } finally {
        setLoading(false);
      }
    }
    loadEvents();
  }, [location]);

  const locationLabel = location.neighborhood || location.city || "your area";

  return (
    <div className="mx-auto max-w-3xl">
      <div className="rounded-2xl border border-line bg-white p-8 shadow-sm">
        <div className="mb-6">
          <div className="mb-3 flex items-center gap-2 text-sm text-muted">
            <MapPin className="size-4" />
            <span>
              {location.city && location.neighborhood
                ? `${location.neighborhood}, ${location.city}`
                : location.city || "Your location"}
            </span>
          </div>
          <h2 className="text-2xl font-bold text-ink">Events happening near you</h2>
          <p className="mt-2 text-muted">
            Here's a preview of what's going on in {locationLabel}. Tell us your preferences next to personalize this
            feed.
          </p>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center space-y-4 py-12">
            <Loader2 className="size-8 animate-spin text-brand" />
            <p className="text-sm text-muted">Finding nearby events...</p>
          </div>
        ) : events.length === 0 ? (
          <div className="rounded-xl border border-line bg-surface/50 p-8 text-center">
            <MapPin className="mx-auto size-12 text-muted" />
            <h3 className="mt-4 font-semibold text-ink">No events found nearby</h3>
            <p className="mt-2 text-sm text-muted">
              We couldn't find any upcoming events within 15 km. Try expanding your search radius in the next step.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {events.map((event) => (
              <div
                key={event.id}
                className="flex items-start gap-4 rounded-xl border border-line bg-surface/30 p-4 transition-all hover:border-brand/30 hover:bg-white"
              >
                <div className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
                  <Calendar className="size-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold text-ink">{event.name}</h3>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                    <span className="flex items-center gap-1">
                      <MapPin className="size-3.5" />
                      {event.distanceKm.toFixed(1)} km away
                    </span>
                    {event.neighborhood && <span>• {event.neighborhood}</span>}
                    <span className="flex items-center gap-1">
                      <Calendar className="size-3.5" />
                      {new Date(event.date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                    </span>
                    {event.registrationCount !== undefined && event.registrationCount > 0 && (
                      <span className="flex items-center gap-1">
                        <Users className="size-3.5" />
                        {event.registrationCount} going
                      </span>
                    )}
                  </div>
                </div>
                <Link
                  href={`/e/${event.slug}`}
                  className="shrink-0 text-sm font-medium text-brand hover:underline"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  View
                </Link>
              </div>
            ))}
          </div>
        )}

        <div className="mt-8 flex items-center justify-between gap-4 border-t border-line pt-6">
          <p className="text-sm text-muted">Step 2 of 3</p>
          <button
            onClick={onNext}
            className="flex items-center gap-2 rounded-lg bg-brand px-6 py-3 font-semibold text-white transition-colors hover:bg-brand/90"
          >
            Continue to preferences
            <ChevronRight className="size-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
