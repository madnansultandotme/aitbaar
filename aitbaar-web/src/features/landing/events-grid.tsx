"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowUpRight, CalendarDays, MapPin } from "lucide-react";
import { EVENT_CATEGORY_LABEL } from "@/lib/events/categories";
import type { EventCategory } from "@/generated/prisma/client";

export interface LandingEvent {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  date: Date;
  startTime: string | null;
  location: string | null;
  city: string | null;
  neighborhood: string | null;
  status: string;
  heroImage: string | null;
  category: EventCategory;
}

interface Props {
  events: LandingEvent[];
  unavailable?: boolean;
  isSignedIn: boolean;
  selectedCategory: EventCategory | null;
}

function formatEventDate(date: Date) {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(date));
}

export function EventsGrid({ events, unavailable = false, isSignedIn, selectedCategory }: Props) {
  const router = useRouter();
  const hostHref = isSignedIn ? "/organizer/events/new" : "/auth/register";

  if (unavailable) {
    return (
      <div role="status" className="rounded-xl border border-line bg-surface px-6 py-10 text-center sm:px-10">
        <AlertCircle aria-hidden="true" className="mx-auto size-8 text-muted" />
        <h3 className="mt-4 text-lg font-semibold text-ink">Events couldn’t load</h3>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">
          There was a problem loading the public event list. Please try again in a moment.
        </p>
        <button
          type="button"
          onClick={() => router.refresh()}
          className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg border border-line bg-white px-5 text-sm font-semibold text-ink transition-colors hover:bg-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          Try again
        </button>
      </div>
    );
  }

  if (events.length === 0) {
    return (
      <div className="rounded-xl border border-line bg-surface px-6 py-10 text-center sm:px-10">
        <CalendarDays aria-hidden="true" className="mx-auto size-8 text-muted" />
        <h3 className="mt-4 text-lg font-semibold text-ink">
          {selectedCategory ? `No upcoming ${EVENT_CATEGORY_LABEL[selectedCategory].toLowerCase()} events` : "No upcoming public events yet"}
        </h3>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">
          {selectedCategory ? "Try another category or clear the filter to see all upcoming public events." : "There aren’t any published events to show right now. Check back soon, or create an event for your community."}
        </p>
        {selectedCategory && <Link href="/#upcoming-events" className="mt-3 inline-flex min-h-11 items-center font-semibold text-brand underline">Clear category filter</Link>}
        <Link
          href={hostHref}
          className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-brand/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          Host an event
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
      {events.map((event) => {
        const eventLocation = event.location || event.neighborhood || event.city;
        const isHappening = event.status === "ONGOING" || event.status === "ATTENDANCE_OPEN";

        return (
          <Link
            key={event.id}
            href={`/e/${event.slug}`}
            aria-label={`View ${event.name}`}
            className="group flex min-w-0 flex-col rounded-xl border border-line bg-white transition-colors hover:border-brand/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
          >
            <div className="relative aspect-[16/10] overflow-hidden rounded-t-xl bg-surface">
              {event.heroImage ? (
                <img
                  src={event.heroImage}
                  alt=""
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                />
              ) : (
                <div className="flex h-full items-end bg-brand/5 p-5">
                  <span className="text-sm font-semibold tracking-wide text-brand">AITBAAR EVENT</span>
                </div>
              )}
              {isHappening && (
                <span className="absolute left-3 top-3 rounded-full bg-white px-3 py-1 text-xs font-semibold text-brand shadow-sm">
                  Happening now
                </span>
              )}
            </div>

            <div className="flex flex-1 flex-col p-5">
              <span className="mb-2 w-fit rounded-full bg-brand/5 px-2.5 py-1 text-xs font-semibold text-brand">
                {EVENT_CATEGORY_LABEL[event.category]}
              </span>
              <h3 className="line-clamp-2 text-lg font-semibold leading-snug text-ink transition-colors group-hover:text-brand">
                {event.name}
              </h3>
              {event.description && (
                <p className="mt-2 line-clamp-2 text-sm leading-6 text-muted">{event.description}</p>
              )}

              <div className="mt-5 space-y-2 text-sm text-muted">
                <div className="flex items-center gap-2">
                  <CalendarDays aria-hidden="true" className="size-4 shrink-0" />
                  <span>
                    {formatEventDate(event.date)}
                    {event.startTime && ` · ${event.startTime}`}
                  </span>
                </div>
                {eventLocation && (
                  <div className="flex items-center gap-2">
                    <MapPin aria-hidden="true" className="size-4 shrink-0" />
                    <span className="truncate">{eventLocation}</span>
                  </div>
                )}
              </div>

              <span className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-brand">
                Event details
                <ArrowUpRight aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </span>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
