import type { Event } from "@/generated/prisma/client";
import { Calendar, MapPin } from "lucide-react";

interface HeroSectionProps {
  event: Event;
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
                {new Date(event.date).toLocaleDateString("en-US", {
                  weekday: "long",
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </span>
            </div>
          )}
          {event.location && (
            <div className="flex items-center gap-2">
              <MapPin className="h-5 w-5" />
              <span>{event.location}</span>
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
