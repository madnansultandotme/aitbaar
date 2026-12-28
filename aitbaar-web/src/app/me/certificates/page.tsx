import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePageMember } from "@/lib/auth/authorization";
import { getEligibleEvents } from "@/server/services/certificate.service";
import { getParticipantForAccount } from "@/server/services/participant-access.service";
import { EmptyState, Notice, PageHeader, ButtonLink } from "@/components/ui";
import { EventCertificateCard } from "@/features/certificates/event-certificate-card";

export const metadata = { title: "Certificates" };

export default async function AttendingCertificatesPage() {
  const user = await requirePageMember();
  
  // Redirect hosts (organizers) to their dashboard
  if (user.role === "HOST") {
    redirect("/organizer/certificates");
  }
  
  const participant = user.emailVerified ? await getParticipantForAccount(user.id) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Your certificates</h1>
          <p className="mt-1 text-sm text-muted">
            {user.email}
          </p>
        </div>
        <Link 
          href="/api/auth/sign-out" 
          className="text-sm font-medium text-muted hover:text-ink transition-colors"
        >
          Not you? Sign out
        </Link>
      </div>
      
      {!user.emailVerified && (
        <Notice tone="warn">
          Verify your email to see your certificates. Check your inbox for a verification link, or{" "}
          <Link href="/settings" className="font-medium underline">
            change your email in Settings
          </Link>
          .
        </Notice>
      )}
      {user.emailVerified && !participant && (
        <EmptyState
          title="No events yet"
          description="You haven't registered for any events. Browse events on organizer pages to register."
        />
      )}
      {participant && <CertificatesList participantId={participant.id} />}
    </div>
  );
}

async function CertificatesList({ participantId }: { participantId: string }) {
  const events = await getEligibleEvents(participantId);
  if (events.length === 0) {
    return (
      <EmptyState
        title="No certificates available"
        description="Register for events and check in to earn certificates."
      />
    );
  }
  return (
    <ul className="space-y-4">
      {events.map((e) => (
        <li key={e.eventId}>
          <EventCertificateCard item={e} detailed />
        </li>
      ))}
    </ul>
  );
}
