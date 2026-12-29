import type { Event } from "@/generated/prisma/client";
import { Calendar, Clock, MapPin } from "lucide-react";
import { formatDate } from "@/components/ui";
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
    <section className="relative overflow-hidden">
      {/* Hero Image */}
      {event.heroImage && (
        <div className="absolute inset-0 z-0">
          <img
            src={event.heroImage}
            alt={event.name}
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/40 to-black/80" />
        </div>
      )}

      {/* Content */}
      <div
        className={`relative z-10 container mx-auto max-w-6xl px-4 ${
          event.heroImage ? "py-32 text-white" : "py-16"
        }`}
      >
        {/* Logo */}
        {event.eventLogoUrl && (
          <div className="mb-8">
            <img
              src={event.eventLogoUrl}
              alt={`${event.name} logo`}
              className="h-16 w-auto"
            />
          </div>
        )}

        <p className={`mb-3 text-sm font-semibold ${event.heroImage ? "text-white" : "text-brand"}`}>
          {EVENT_CATEGORY_LABEL[event.category]}
        </p>

        {/* Event Name */}
        <h1 className="mb-4 text-4xl font-bold md:text-5xl lg:text-6xl">
          {event.name}
        </h1>

        {/* Event Details */}
        <div className="mb-6 flex flex-wrap items-center gap-4 text-lg">
          {event.date && (
            <div className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              <span>
                {event.totalDays && event.totalDays > 1 && event.startDate && event.endDate
                  ? `${scheduleRangeText(event.startDate, event.endDate)} · ${event.totalDays} days`
                  : formatDate(event.date)}
              </span>
            </div>
          )}
          {(event.startTime || event.location) && (
            <div className="flex flex-wrap items-center gap-4">
              {event.startTime && (
                <div className="flex items-center gap-2">
                  <Clock className="h-5 w-5" aria-hidden />
                  <span>{event.startTime}{event.endTime ? ` – ${event.endTime}` : ""}</span>
                </div>
              )}
              {event.location && (
                <div className="flex items-center gap-2">
                  <MapPin className="h-5 w-5" aria-hidden />
                  <span>{event.location}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Description */}
        {event.description && (
          <p
            className={`max-w-3xl text-lg ${
              event.heroImage ? "text-white/90" : "text-muted-foreground"
            }`}
          >
            {event.description}
          </p>
        )}

        {/* Intro Video */}
        {event.introVideoUrl && (
          <div className="mt-8 aspect-video max-w-3xl overflow-hidden rounded-lg shadow-2xl">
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
  // YouTube
  const youtubeMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&]+)/);
  if (youtubeMatch) {
    return `https://www.youtube.com/embed/${youtubeMatch[1]}`;
  }

  // Vimeo
  const vimeoMatch = url.match(/vimeo\.com\/(\d+)/);
  if (vimeoMatch) {
    return `https://player.vimeo.com/video/${vimeoMatch[1]}`;
  }

  // Return as-is if already an embed URL
  return url;
}
