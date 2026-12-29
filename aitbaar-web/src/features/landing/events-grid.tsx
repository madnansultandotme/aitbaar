"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, CalendarDays, MapPin } from "lucide-react";
import { EVENT_CATEGORY_LABEL } from "@/lib/events/categories";
import type { EventCategory } from "@/generated/prisma/client";
import { EmptyStateIllustration, EventCover, StatusIndicator } from "@/components/visual";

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
      <div role="status" className="rounded-xl border border-line bg-white px-6 py-12 text-center sm:px-10">
        <EmptyStateIllustration variant="error" />
        <h3 className="mt-4 text-lg font-semibold text-ink">Events couldn’t load</h3>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">
          There was a problem loading the public event list. Please try again in a moment.
        </p>
        <button
          type="button"
          onClick={() => router.refresh()}
          className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg border border-line bg-white px-5 text-sm font-semibold text-ink transition-[background-color,border-color] duration-150 hover:border-brand/40 hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          Try again
        </button>
      </div>
    );
  }

  if (events.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-line bg-white px-6 py-12 text-center sm:px-10">
        <EmptyStateIllustration variant="events" />
        <h3 className="mt-4 text-lg font-semibold text-ink">
          {selectedCategory
            ? `No upcoming ${EVENT_CATEGORY_LABEL[selectedCategory].toLowerCase()} events`
            : "Your next gathering starts here"}
        </h3>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">
          {selectedCategory
            ? "Try another category or clear the filter to explore all upcoming public events."
            : "There aren’t any published events scheduled right now. Check back soon, or create an event for your community."}
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {selectedCategory && (
            <Link
              href="/#upcoming-events"
              className="inline-flex min-h-11 items-center rounded-lg border border-line bg-white px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface"
            >
              Clear filter
            </Link>
          )}
          <Link
            href={hostHref}
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            Create an event
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {events.map((event) => {
        const eventLocation = event.location || event.neighborhood || event.city;
        const isHappening = event.status === "ONGOING" || event.status === "ATTENDANCE_OPEN";

        return (
          <Link
            key={event.id}
            href={`/e/${event.slug}`}
            aria-label={`View ${event.name}`}
            className="group flex min-w-0 flex-col overflow-hidden rounded-xl border border-line bg-white transition-[border-color,box-shadow] duration-200 hover:border-brand/40 hover:shadow-[0_12px_28px_-22px_rgba(15,23,42,0.28)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
          >
            <EventCover
              src={event.heroImage}
              alt=""
              category={event.category}
              date={event.date}
              aspect="aspect-[16/10]"
              className="border-b border-line/60"
            >
              {isHappening && (
                <div className="absolute left-3 top-3">
                  <StatusIndicator tone="live" label="Check-in open" className="bg-white/95 shadow-xs" />
                </div>
              )}
            </EventCover>

            <div className="flex flex-1 flex-col p-5">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <span className="rounded-full border border-brand-border/70 bg-brand-soft/60 px-2.5 py-0.5 text-[11px] font-semibold text-brand">
                  {EVENT_CATEGORY_LABEL[event.category]}
                </span>
              </div>
              <h3 className="line-clamp-2 text-lg font-semibold leading-snug text-ink transition-colors duration-150 group-hover:text-brand">
                {event.name}
              </h3>
              {event.description && (
                <p className="mt-2 line-clamp-2 text-sm leading-6 text-muted">{event.description}</p>
              )}

              <div className="mt-auto space-y-2 pt-5 text-sm text-muted">
                <div className="flex items-center gap-2">
                  <CalendarDays aria-hidden="true" className="size-4 shrink-0 text-slate-400" />
                  <span>
                    {formatEventDate(event.date)}
                    {event.startTime && ` · ${event.startTime}`}
                  </span>
                </div>
                {eventLocation && (
                  <div className="flex items-center gap-2">
                    <MapPin aria-hidden="true" className="size-4 shrink-0 text-slate-400" />
                    <span className="truncate">{eventLocation}</span>
                  </div>
                )}
              </div>

              <span className="mt-5 inline-flex items-center gap-1 border-t border-line/60 pt-3.5 text-sm font-semibold text-brand">
                View event
                <ArrowUpRight
                  aria-hidden="true"
                  className="size-4 transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                />
              </span>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
