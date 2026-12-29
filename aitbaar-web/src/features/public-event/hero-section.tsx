import type { Event } from "@/generated/prisma/client";
import { Calendar, Clock, MapPin } from "lucide-react";
import { formatDate } from "@/components/ui";
import { EventVisualFallback } from "@/components/visual";
import { scheduleRangeText } from "@/lib/events/schedule";
import { EVENT_CATEGORY_LABEL } from "@/lib/events/categories";

type HeroEvent = Pick<Event, "name" | "date" | "startTime" | "endTime" | "location" | "description" | "heroImage" | "eventLogoUrl" | "introVideoUrl" | "category"> & {
  startDate?: Date;
  endDate?: Date;
  totalDays?: number;
};

interface HeroSectionProps {
  event: HeroEvent;
}

export function HeroSection({ event }: HeroSectionProps) {
  return (
    <section className="relative overflow-hidden border-b border-line bg-white">
      {/* Event Cover Image or Subtle Category Fallback */}
      {event.heroImage ? (
        <div className="absolute inset-0 z-0">
          <img
            src={event.heroImage}
            alt={event.name}
            className="h-full w-full object-cover"
          />
          {/* Balanced scrim: keeps event info immediately readable without crushing photography */}
          <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/45 to-ink/30" />
        </div>
      ) : (
        <div className="absolute inset-0 z-0 opacity-65">
          <EventVisualFallback category={event.category} />
        </div>
      )}

      {/* Content */}
      <div
        className={`relative z-10 mx-auto max-w-6xl px-4 ${
          event.heroImage ? "py-20 text-white sm:py-28 lg:py-32" : "py-14 text-ink sm:py-20"
        }`}
      >
        {/* Logo */}
        {event.eventLogoUrl && (
          <div className="mb-6">
            <img
              src={event.eventLogoUrl}
              alt={`${event.name} logo`}
              className={`h-14 w-auto rounded-lg object-contain ${
                event.heroImage ? "bg-white/95 p-1.5 shadow-sm" : ""
              }`}
            />
          </div>
        )}

        <span
          className={`mb-4 inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${
            event.heroImage
              ? "border-white/25 bg-white/15 text-white backdrop-blur-xs"
              : "border-brand-border bg-white/90 text-brand"
          }`}
        >
          {EVENT_CATEGORY_LABEL[event.category]}
        </span>

        {/* Event Name */}
        <h1 className="max-w-4xl text-3xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
          {event.name}
        </h1>

        {/* Event Details */}
        <div
          className={`mt-5 flex flex-wrap items-center gap-x-5 gap-y-2.5 text-sm font-medium sm:text-base ${
            event.heroImage ? "text-white/95" : "text-muted"
          }`}
        >
          {event.date && (
            <div className="flex items-center gap-2">
              <Calendar className="size-4.5 shrink-0" aria-hidden="true" />
              <span>
                {event.totalDays && event.totalDays > 1 && event.startDate && event.endDate
                  ? `${scheduleRangeText(event.startDate, event.endDate)} · ${event.totalDays} days`
                  : formatDate(event.date)}
              </span>
            </div>
          )}
          {event.startTime && (
            <div className="flex items-center gap-2">
              <Clock className="size-4.5 shrink-0" aria-hidden="true" />
              <span>
                {event.startTime}
                {event.endTime ? ` – ${event.endTime}` : ""}
              </span>
            </div>
          )}
          {event.location && (
            <div className="flex items-center gap-2">
              <MapPin className="size-4.5 shrink-0" aria-hidden="true" />
              <span>{event.location}</span>
            </div>
          )}
        </div>

        {/* Description */}
        {event.description && (
          <p
            className={`mt-5 max-w-3xl text-base leading-7 sm:text-lg ${
              event.heroImage ? "text-white/90" : "text-muted"
            }`}
          >
            {event.description}
          </p>
        )}

        {/* Intro Video */}
        {event.introVideoUrl && (
          <div className="mt-8 aspect-video max-w-3xl overflow-hidden rounded-xl border border-line/60 bg-black aitbaar-card-shadow-lg">
            <iframe
              src={getEmbedUrl(event.introVideoUrl)}
              title="Event intro video"
              className="h-full w-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        )}
      </div>
    </section>
  );
}

function getEmbedUrl(url: string): string {
  const youtubeMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&]+)/);
  if (youtubeMatch) {
    return `https://www.youtube.com/embed/${youtubeMatch[1]}`;
  }

  const vimeoMatch = url.match(/vimeo\.com\/(\d+)/);
  if (vimeoMatch) {
    return `https://player.vimeo.com/video/${vimeoMatch[1]}`;
  }

  return url;
}
