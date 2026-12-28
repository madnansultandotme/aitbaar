import type { Speaker } from "@/generated/prisma/client";
import { NewTabHint } from "@/components/ui";
import { Link as LinkIcon, Globe } from "lucide-react";

interface SpeakersSectionProps {
  speakers: Array<Pick<Speaker, "id" | "name" | "title" | "organization" | "photoUrl" | "bio" | "linkedIn" | "twitter" | "website">>;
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
                    className="inline-flex size-11 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                    title="LinkedIn"
                  >
                    <LinkIcon className="size-4" aria-hidden />
                    <span className="sr-only">LinkedIn profile for {speaker.name}</span>
                    <NewTabHint />
                  </a>
                )}
                {speaker.twitter && (
                  <a
                    href={speaker.twitter}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex size-11 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                    title="Twitter/X"
                  >
                    <LinkIcon className="size-4" aria-hidden />
                    <span className="sr-only">Twitter/X profile for {speaker.name}</span>
                    <NewTabHint />
                  </a>
                )}
                {speaker.website && (
                  <a
                    href={speaker.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex size-11 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                    title="Website"
                  >
                    <Globe className="size-4" aria-hidden />
                    <span className="sr-only">Website for {speaker.name}</span>
                    <NewTabHint />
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
