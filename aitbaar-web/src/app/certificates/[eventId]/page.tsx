import { notFound, redirect } from "next/navigation";
import { PublicShell } from "@/components/public-shell";
import { BackLink } from "@/components/ui";
import { getCurrentParticipant } from "@/lib/auth/participant-session";
import { getEligibleEvents } from "@/server/services/certificate.service";
import { EventCertificateCard } from "@/features/certificates/event-certificate-card";

export const metadata = { title: "Certificate", robots: { index: false } };

export default async function EventCertificatePage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  const participant = await getCurrentParticipant();
  if (!participant) redirect("/certificates");

  const item = (await getEligibleEvents(participant.id)).find((event) => event.eventId === eventId);
  if (!item) notFound();

  return (
    <PublicShell width="max-w-2xl">
      <BackLink href="/certificates">All events</BackLink>
      <EventCertificateCard item={item} detailed />
    </PublicShell>
  );
}
