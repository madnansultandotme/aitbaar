import Link from "next/link";
import { PublicShell } from "@/components/public-shell";
import { Card, EmptyState } from "@/components/ui";
import { getCurrentParticipant } from "@/lib/auth/participant-session";
import { getEligibleEvents } from "@/server/services/certificate.service";
import { EventCertificateCard } from "@/features/certificates/event-certificate-card";
import { PortalSignOut, VerifyIdentity } from "@/features/certificates/portal-client";
import { AchievementList } from "@/features/reputation/achievement-badge";
import { ParticipantLeaderboardPreference } from "@/features/reputation/participant-leaderboard-preference";
import { getParticipantLeaderboardPreference, getParticipantReputation } from "@/server/services/reputation.service";

export const metadata = { title: "Your certificates", robots: { index: false } };

export default async function CertificatesPortalPage() {
  const participant = await getCurrentParticipant();

  if (!participant) {
    return (
      <PublicShell>
        <Card className="p-5 sm:p-6">
          <h1 className="text-2xl font-semibold tracking-tight">Your certificates</h1>
          <p className="mb-6 mt-1 text-sm text-muted">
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
    <PublicShell width="max-w-2xl">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Your certificates</h1>
          <p className="text-sm text-muted">{participant.email}</p>
        </div>
        <PortalSignOut />
      </div>
      <Card className="mb-6 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-muted">Verified participation</p>
            <p className="mt-1 text-3xl font-semibold tabular-nums text-ink">{reputation.metrics.score.toLocaleString()} <span className="text-sm font-medium text-muted">points</span></p>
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
          <Link href="/leaderboard?tab=participants" className="text-sm font-semibold text-brand underline">View leaderboard</Link>
        </div>
        <div className="mt-5">
          <h2 className="mb-3 text-sm font-semibold text-ink">Earned achievements</h2>
          <AchievementList achievements={reputation.achievements} />
        </div>
        {preference && (
          <ParticipantLeaderboardPreference
            enabled={preference.enabled}
            displayName={preference.displayName}
            suggestedName={preference.suggestedName}
          />
        )}
      </Card>
      {events.length === 0 ? (
        <EmptyState title="No events found" description="There are no registrations linked to this verified email yet." />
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
