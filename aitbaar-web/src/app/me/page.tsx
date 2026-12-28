import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePageMember } from "@/lib/auth/authorization";
import { getEligibleEvents } from "@/server/services/certificate.service";
import { getParticipantForAccount } from "@/server/services/participant-access.service";
import { EmptyState, Notice } from "@/components/ui";
import { EventCertificateCard } from "@/features/certificates/event-certificate-card";

export const metadata = { title: "Home" };

export default async function AttendingHomePage() {
  const user = await requirePageMember();
  
  // Redirect hosts (organizers) to their dashboard
  if (user.role === "HOST") {
    redirect("/organizer");
  }
  
  const participant = user.emailVerified ? await getParticipantForAccount(user.id) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Home</h1>
          <p className="mt-1 text-sm text-muted">
            Your upcoming events and registrations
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
          Verify your email to see the events you registered for. Check your inbox for a verification link.
        </Notice>
      )}
      {user.emailVerified && !participant && (
        <EmptyState
          title="No events yet"
          description="You haven't registered for any events. Browse events on organizer pages to register."
        />
      )}
      {participant && <AttendingList participantId={participant.id} />}
    </div>
  );
}

async function AttendingList({ participantId }: { participantId: string }) {
  const events = await getEligibleEvents(participantId);
  if (events.length === 0) {
    return (
      <EmptyState
        title="No events found"
        description="You have no current registrations. Check back after you register for an event."
      />
    );
  }
  return (
    <ul className="space-y-4">
      {events.map((e) => (
        <li key={e.eventId}>
          <EventCertificateCard item={e} />
        </li>
      ))}
    </ul>
  );
}
