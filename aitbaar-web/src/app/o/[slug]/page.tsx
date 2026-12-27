import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { PublicShell } from "@/components/public-shell";
import { EmptyState, ButtonLink } from "@/components/ui";
import { getPublicOrganizer } from "@/server/services/organizer-profile.service";
import { OrganizerHeader } from "@/features/public-organizer/organizer-header";
import { OrganizerStats } from "@/features/public-organizer/organizer-stats";
import { EventsList } from "@/features/public-organizer/events-list";
import { ShareProfileButton } from "@/features/public-organizer/share-profile-button";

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

  // Serialize dates for client component to avoid hydration issues
  const serializedEvents = events.map((event) => ({
    ...event,
    date: event.date.toISOString(),
    startDate: event.startDate.toISOString(),
    endDate: event.endDate.toISOString(),
    days: event.days.map((day) => ({
      ...day,
      date: day.date.toISOString(),
    })),
  }));

  return (
    <PublicShell width="max-w-4xl">
      {/* Header with profile info */}
      <OrganizerHeader profile={profile} />

      {/* Bio if exists */}
      {profile.bio && (
        <div className="mt-6 rounded-xl border border-line bg-white p-6 shadow-sm">
          <p className="text-base whitespace-pre-line text-ink leading-relaxed">
            {profile.bio}
          </p>
        </div>
      )}

      {/* Statistics Cards */}
      <div className="mt-6">
        <OrganizerStats stats={profile.stats} />
      </div>

      {/* Events Section */}
      <div className="mt-10">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-ink">
              Events
              <span className="ml-2 inline-flex items-center justify-center rounded-full bg-muted px-2 py-0.5 text-sm font-medium text-muted-foreground">
                {events.length}
              </span>
            </h2>
          </div>
          <div className="flex gap-2">
            <ShareProfileButton />
            <ButtonLink variant="secondary" href="/verify">
              Verify a certificate
            </ButtonLink>
          </div>
        </div>

        {events.length === 0 ? (
          <EmptyState 
            title="No public events yet" 
            description={`Published events and claimable certificates from ${profile.displayName} will appear here once they go live.`}
          />
        ) : (
          <EventsList 
            events={serializedEvents} 
            organizerSlug={profile.slug}
          />
        )}
      </div>
    </PublicShell>
  );
}
