import Link from "next/link";
import { PublicShell } from "@/components/public-shell";
import { BackLink, Card, Notice } from "@/components/ui";
import { getCurrentParticipant } from "@/lib/auth/participant-session";
import { getEligibleEvents } from "@/server/services/certificate.service";
import { EventCertificateCard } from "@/features/certificates/event-certificate-card";

export const metadata = { title: "Certificate", robots: { index: false } };

export default async function EventCertificatePage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const participant = await getCurrentParticipant();

  if (!participant) {
    return (
      <PublicShell>
        <Card className="space-y-3 p-5">
          <Notice tone="warn">Verify your email to view this certificate.</Notice>
          <Link href="/certificates" className="block text-center text-sm font-medium text-brand underline">
            Verify my email
          </Link>
        </Card>
      </PublicShell>
    );
  }

  const item = (await getEligibleEvents(participant.id)).find((e) => e.eventId === eventId);
  return (
    <PublicShell width="max-w-2xl">
      <BackLink href="/certificates">All events</BackLink>
      {item ? (
        <EventCertificateCard item={item} detailed />
      ) : (
        <Notice tone="bad">You are not eligible for this certificate.</Notice>
      )}
    </PublicShell>
  );
}
