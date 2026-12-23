import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Globe, MapPin } from "lucide-react";
import { PublicShell } from "@/components/public-shell";
import { PublicEventCard } from "@/components/public-event-card";
import { Card, EmptyState, NewTabHint } from "@/components/ui";
import { getPublicOrganizer } from "@/server/services/organizer-profile.service";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await getPublicOrganizer((await params).slug);
  if (!data) return { title: "Organizer not found" };
  return {
    title: data.profile.displayName,
    description: data.profile.bio?.slice(0, 160) ?? `Events by ${data.profile.displayName} on Aitbaar.`,
  };
}

export default async function OrganizerPublicPage({ params }: Props) {
  const data = await getPublicOrganizer((await params).slug);
  if (!data) notFound();
  const { profile, events } = data;

  return (
    <PublicShell width="max-w-3xl">
      <Card className="p-5 sm:p-6">
        <div className="flex items-start gap-4">
          <span
            aria-hidden
            className="grid size-14 shrink-0 place-items-center rounded-md bg-brand text-xl font-semibold text-white"
          >
            {profile.displayName.trim().charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight break-words">{profile.displayName}</h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
              {profile.location && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="size-4" aria-hidden /> {profile.location}
                </span>
              )}
              {profile.website && (
                <a
                  href={profile.website}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="inline-flex items-center gap-1.5 font-medium text-brand underline"
                >
                  <Globe className="size-4" aria-hidden /> {new URL(profile.website).host}
                  <NewTabHint />
                </a>
              )}
            </p>
          </div>
        </div>
        {profile.bio && <p className="mt-4 text-base whitespace-pre-line text-ink">{profile.bio}</p>}
      </Card>

      <h2 className="mt-10 mb-4 text-lg font-semibold">Events</h2>
      {events.length === 0 ? (
        <EmptyState title="No public events yet" description="Events appear here once the organizer publishes them." />
      ) : (
        <ul className="space-y-3">
          {events.map((e) => (
            <li key={e.id}>
              <PublicEventCard organizerSlug={profile.slug} event={e} />
            </li>
          ))}
        </ul>
      )}
    </PublicShell>
  );
}
