import { PublicShell } from "@/components/public-shell";
import { Card, EmptyState } from "@/components/ui";
import { getCurrentParticipant } from "@/lib/auth/participant-session";
import { getEligibleEvents } from "@/server/services/certificate.service";
import { VerifyIdentity, PortalSignOut } from "@/features/certificates/portal-client";
import { EventCertificateCard } from "@/features/certificates/event-certificate-card";

export const metadata = { title: "Your certificates", robots: { index: false } };

export default async function CertificatesPortalPage() {
  const participant = await getCurrentParticipant();

  if (!participant) {
    return (
      <PublicShell>
        <Card className="p-5 sm:p-6">
          <h1 className="text-2xl font-semibold tracking-tight">Get your certificate</h1>
          <p className="mt-1 mb-6 text-sm text-muted">Verify your email to see the events you attended.</p>
          <VerifyIdentity />
        </Card>
      </PublicShell>
    );
  }

  const events = await getEligibleEvents(participant.id);
  return (
    <PublicShell width="max-w-2xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Your certificates</h1>
          {/* Only the verified email: the shared participant name may have been typed by someone else. */}
          <p className="text-sm text-muted">{participant.email}</p>
        </div>
        <PortalSignOut />
      </div>
      {events.length === 0 ? (
        <EmptyState title="No events found" description="You have no current registrations." />
      ) : (
        <ul className="space-y-4">
          {events.map((e) => (
            <li key={e.eventId}>
              <EventCertificateCard item={e} />
            </li>
          ))}
        </ul>
      )}
    </PublicShell>
  );
}
