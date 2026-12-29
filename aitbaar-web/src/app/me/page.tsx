import Link from "next/link";
import { requirePageMember } from "@/lib/auth/authorization";
import { getEligibleEvents } from "@/server/services/certificate.service";
import { getParticipantForAccount } from "@/server/services/participant-access.service";
import { Notice } from "@/components/ui";
import { EmptyStateIllustration } from "@/components/visual";
import { EventCertificateCard } from "@/features/certificates/event-certificate-card";

export const metadata = { title: "Home" };

export default async function AttendingHomePage() {
  const user = await requirePageMember();
  const participant = user.emailVerified ? await getParticipantForAccount(user.id) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Home</h1>
          <p className="mt-1 text-sm text-muted">
            Your upcoming events, attendance records, and registrations
          </p>
        </div>
        <Link
          href="/api/auth/sign-out"
          className="text-sm font-medium text-muted transition-colors hover:text-ink"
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
        <div className="rounded-xl border border-dashed border-line bg-white px-6 py-12 text-center">
          <EmptyStateIllustration variant="events" />
          <p className="mt-4 text-base font-semibold text-ink">Your next gathering starts here</p>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-muted">
            You haven’t registered for any events yet. Explore upcoming public events to join your first community.
          </p>
          <Link
            href="/#upcoming-events"
            className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-hover"
          >
            Explore events
          </Link>
        </div>
      )}
      {participant && <AttendingList participantId={participant.id} />}
    </div>
  );
}

async function AttendingList({ participantId }: { participantId: string }) {
  const events = await getEligibleEvents(participantId);
  if (events.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-line bg-white px-6 py-12 text-center">
        <EmptyStateIllustration variant="events" />
        <p className="mt-4 text-base font-semibold text-ink">No active registrations</p>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-muted">
          Check back here after you register for an upcoming event.
        </p>
        <Link
          href="/#upcoming-events"
          className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-hover"
        >
          Browse events
        </Link>
      </div>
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
