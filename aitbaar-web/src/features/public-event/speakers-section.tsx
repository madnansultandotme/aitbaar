import type { Speaker } from "@/generated/prisma/client";
import { Link as LinkIcon, Globe } from "lucide-react";

interface SpeakersSectionProps {
  speakers: Speaker[];
}

export function SpeakersSection({ speakers }: SpeakersSectionProps) {
  return (
    <section id="speakers">
      <h2 className="mb-12 text-center text-4xl font-bold">Speakers</h2>

      <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
        {speakers.map((speaker) => (
          <div
            key={speaker.id}
            className="group overflow-hidden rounded-lg border bg-white p-6 transition-shadow hover:shadow-lg"
          >
            <div className="mb-4 flex items-start gap-4">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface">
                {speaker.photoUrl ? (
                  <img
                    src={speaker.photoUrl}
                    alt={speaker.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="text-xl font-semibold">
                    {speaker.name
                      .split(" ")
                      .map((n) => n[0])
                      .join("")
                      .toUpperCase()
                      .slice(0, 2)}
                  </span>
                )}
              </div>

              <div className="flex-1 min-w-0">
                <h3 className="font-semibold">{speaker.name}</h3>
                {speaker.title && (
                  <p className="text-sm text-muted-foreground">{speaker.title}</p>
                )}
                {speaker.organization && (
                  <p className="text-sm text-muted-foreground">
                    {speaker.organization}
                  </p>
                )}
              </div>
            </div>

            {speaker.bio && (
              <p className="mb-4 text-sm text-muted-foreground line-clamp-4">
                {speaker.bio}
              </p>
            )}

            {(speaker.linkedIn || speaker.twitter || speaker.website) && (
              <div className="flex gap-3">
                {speaker.linkedIn && (
                  <a
                    href={speaker.linkedIn}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-muted-foreground transition-colors hover:text-brand"
                    title="LinkedIn"
                  >
                    <LinkIcon className="h-4 w-4" />
                  </a>
                )}
                {speaker.twitter && (
                  <a
                    href={speaker.twitter}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-muted-foreground transition-colors hover:text-brand"
                    title="Twitter/X"
                  >
                    <LinkIcon className="h-4 w-4" />
                  </a>
                )}
                {speaker.website && (
                  <a
                    href={speaker.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-muted-foreground transition-colors hover:text-brand"
                    title="Website"
                  >
                    <Globe className="h-4 w-4" />
                  </a>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
