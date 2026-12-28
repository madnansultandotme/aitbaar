import Link from "next/link";
import { PublicShell } from "@/components/public-shell";
import { BackLink, Card, Notice } from "@/components/ui";
import { db } from "@/lib/db/client";
import { getEligibleEvents } from "@/server/services/certificate.service";
import { enforceRateLimit, getClientIp, RATE_LIMITS } from "@/lib/security/rate-limit";
import { EventCertificateCard } from "@/features/certificates/event-certificate-card";

export const metadata = { title: "Certificate", robots: { index: false } };

export default async function EventCertificatePage({ 
  params, 
  searchParams 
}: { 
  params: Promise<{ eventId: string }>; 
  searchParams: Promise<{ email?: string }>;
}) {
  const { eventId } = await params;
  const sp = await searchParams;
  const email = sp.email?.trim().toLowerCase();

  if (!email) {
    return (
      <PublicShell>
        <Card className="space-y-3 p-5">
          <Notice tone="warn">Please provide your email to view this certificate.</Notice>
          <Link href="/certificates" className="block text-center text-sm font-medium text-brand underline">
            Enter my email
          </Link>
        </Card>
      </PublicShell>
    );
  }

  // Rate limit: 20 requests per minute per IP
  const ip = await getClientIp();
  await enforceRateLimit(RATE_LIMITS.certificateAccess, ip);

  const participant = await db.participant.findUnique({
    where: { email },
    select: { id: true, email: true }
  });

  if (!participant) {
    return (
      <PublicShell>
        <Card className="space-y-3 p-5">
          <Notice tone="bad">No participant found with email: {email}</Notice>
          <Link href="/certificates" className="block text-center text-sm font-medium text-brand underline">
            Try a different email
          </Link>
        </Card>
      </PublicShell>
    );
  }

  const item = (await getEligibleEvents(participant.id)).find((e) => e.eventId === eventId);
  return (
    <PublicShell width="max-w-2xl">
      <BackLink href={`/certificates?email=${encodeURIComponent(email)}`}>All events</BackLink>
      {item ? (
        <EventCertificateCard item={item} detailed />
      ) : (
        <Notice tone="bad">You are not eligible for this certificate.</Notice>
      )}
    </PublicShell>
  );
}
