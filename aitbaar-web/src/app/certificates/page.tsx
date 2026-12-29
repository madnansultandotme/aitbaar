import Link from "next/link";
import { PublicShell } from "@/components/public-shell";
import { Card } from "@/components/ui";
import { EmptyStateIllustration } from "@/components/visual";
import { getCurrentParticipant } from "@/lib/auth/participant-session";
import { getEligibleEvents } from "@/server/services/certificate.service";
import { EventCertificateCard } from "@/features/certificates/event-certificate-card";
import { PortalSignOut, VerifyIdentity } from "@/features/certificates/portal-client";
import { AchievementJourney, AchievementList } from "@/features/reputation/achievement-badge";
import { ParticipantLeaderboardPreference } from "@/features/reputation/participant-leaderboard-preference";
import { getParticipantLeaderboardPreference, getParticipantReputation } from "@/server/services/reputation.service";

export const metadata = { title: "Your certificates", robots: { index: false } };

export default async function CertificatesPortalPage() {
  const participant = await getCurrentParticipant();

  if (!participant) {
    return (
      <PublicShell width="max-w-lg">
        <Card className="p-6 sm:p-8 aitbaar-card-shadow">
          <EmptyStateIllustration variant="certificates" className="mb-4" />
          <h1 className="text-2xl font-bold tracking-tight text-ink text-center">Your certificates</h1>
          <p className="mb-6 mt-1.5 text-center text-sm leading-6 text-muted">
            Verify the email address you used to register. We’ll send a one-time code; entering your email alone never reveals registration details.
          </p>
          <VerifyIdentity />
        </Card>
      </PublicShell>
    );
  }

  const [events, reputation, preference] = await Promise.all([
    getEligibleEvents(participant.id),
    getParticipantReputation(participant.id),
    getParticipantLeaderboardPreference(participant.id),
  ]);

  return (
    <PublicShell width="max-w-3xl">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Your certificates</h1>
          <p className="text-sm text-muted">{participant.email}</p>
        </div>
        <PortalSignOut />
      </div>

      <Card className="mb-6 p-5 sm:p-6 aitbaar-card-shadow">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-[0.08em] text-muted uppercase">Verified participation</p>
            <p className="mt-1 text-3xl font-bold tabular-nums text-ink">
              {reputation.metrics.score.toLocaleString()}{" "}
              <span className="text-sm font-medium text-muted">points</span>
            </p>
            <p className="mt-1 text-sm text-muted">
              {reputation.metrics.eventsAttended} distinct events · {reputation.metrics.organizerCount} communities
              {reputation.metrics.categoryCount > 0 ? ` · ${reputation.metrics.categoryCount} categories` : ""}
            </p>
            {reputation.metrics.eligibleEvents > 0 && (
              <p className="mt-1 text-xs text-muted">
                {Math.round(reputation.metrics.attendanceRate * 100)}% attendance reliability across {reputation.metrics.eligibleEvents} finalized events
              </p>
            )}
          </div>
          <Link href="/leaderboard?tab=participants" className="text-sm font-semibold text-brand underline">
            View leaderboard
          </Link>
        </div>

        <div className="mt-5 border-t border-line pt-5">
          <h2 className="mb-3 text-sm font-semibold text-ink">Earned achievements</h2>
          {reputation.achievements.length > 0 ? (
            <AchievementList achievements={reputation.achievements} />
          ) : (
            <div className="rounded-xl border border-dashed border-line bg-surface/60 px-5 py-6 text-center">
              <EmptyStateIllustration variant="achievements" className="h-20" />
              <p className="mt-2 text-sm font-semibold text-ink">Your first footprint is waiting</p>
              <p className="mt-1 text-xs text-muted">Check in to a qualifying event to begin your recognition record.</p>
              <Link href="/#upcoming-events" className="mt-3 inline-flex text-xs font-semibold text-brand underline">
                Explore events
              </Link>
            </div>
          )}
        </div>

        <details className="mt-5 border-t border-line pt-4">
          <summary className="cursor-pointer text-sm font-semibold text-brand hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
            View full participant milestone journey
          </summary>
          <div className="mt-4">
            <AchievementJourney scope="PARTICIPANT" earned={reputation.achievements} />
          </div>
        </details>

        {preference && (
          <ParticipantLeaderboardPreference
            enabled={preference.enabled}
            displayName={preference.displayName}
            suggestedName={preference.suggestedName}
          />
        )}
      </Card>

      {events.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line bg-white px-6 py-12 text-center">
          <EmptyStateIllustration variant="events" />
          <p className="mt-4 text-base font-semibold text-ink">No registrations yet</p>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-muted">
            There are no registrations linked to this verified email yet. Explore upcoming public events to get started.
          </p>
          <Link
            href="/#upcoming-events"
            className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-hover"
          >
            Explore events
          </Link>
        </div>
      ) : (
        <ul className="space-y-4">
          {events.map((event) => (
            <li key={event.eventId}>
              <EventCertificateCard item={event} />
            </li>
          ))}
        </ul>
      )}
      <p className="mt-6 text-sm text-muted">
        Need help? <Link href="/verify" className="font-medium text-brand underline">Verify a certificate</Link>.
      </p>
    </PublicShell>
  );
}
