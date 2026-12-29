import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PublicShell } from "@/components/public-shell";
import { ButtonLink } from "@/components/ui";
import { EmptyStateIllustration } from "@/components/visual";
import { getPublicOrganizer } from "@/server/services/organizer-profile.service";
import { OrganizerHeader } from "@/features/public-organizer/organizer-header";
import { OrganizerStats } from "@/features/public-organizer/organizer-stats";
import { EventsList } from "@/features/public-organizer/events-list";
import { ShareProfileButton } from "@/features/public-organizer/share-profile-button";
import { AchievementJourney, AchievementList } from "@/features/reputation/achievement-badge";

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
  const { profile, events, reputation } = data;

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
      {reputation?.achievements.length ? (
        <section aria-labelledby="organizer-achievements-heading" className="mt-6 rounded-xl border border-line bg-white p-5">
          <h2 id="organizer-achievements-heading" className="mb-3 text-sm font-semibold text-ink">Community achievements</h2>
          <AchievementList achievements={reputation.achievements} />
          <details className="mt-4 border-t border-line pt-3">
            <summary className="cursor-pointer text-xs font-semibold text-brand hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
              View organizer impact journey
            </summary>
            <div className="mt-4">
              <AchievementJourney scope="ORGANIZER" earned={reputation.achievements} />
            </div>
          </details>
        </section>
      ) : null}

      {/* Events Section */}
      <div className="mt-10">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-ink">
              Events
              <span className="ml-2 inline-flex min-w-7 items-center justify-center rounded-full bg-surface px-2 py-0.5 text-sm font-medium text-muted">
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
          <div className="rounded-xl border border-dashed border-line bg-white px-6 py-12 text-center">
            <EmptyStateIllustration variant="events" />
            <p className="mt-4 text-base font-semibold text-ink">No public events yet</p>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-muted">
              Published events and claimable certificates from {profile.displayName} will appear here once they go live.
            </p>
          </div>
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
