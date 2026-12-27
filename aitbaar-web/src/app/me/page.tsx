import { requirePageMember } from "@/lib/auth/authorization";
import { getEligibleEvents } from "@/server/services/certificate.service";
import { getParticipantForAccount } from "@/server/services/participant-access.service";
import { EmptyState, Notice, PageHeader } from "@/components/ui";
import { EventCertificateCard } from "@/features/certificates/event-certificate-card";

export const metadata = { title: "Home" };

export default async function AttendingHomePage() {
  const user = await requirePageMember();
  const participant = user.emailVerified ? await getParticipantForAccount(user.id) : null;

  return (
    <>
      <PageHeader title="Home" description="Your upcoming events and registrations" />
      {!user.emailVerified && (
        <div className="mb-6">
          <Notice tone="warn">
            Verify your email to see the events you registered for. Check your inbox for a verification link.
          </Notice>
        </div>
      )}
      {user.emailVerified && !participant && (
        <EmptyState
          title="No events yet"
          description="You haven't registered for any events. Browse events on organizer pages to register."
        />
      )}
      {participant && <AttendingList participantId={participant.id} />}
    </>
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
