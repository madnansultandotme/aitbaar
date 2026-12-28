import { PublicShell } from "@/components/public-shell";
import { Card, EmptyState } from "@/components/ui";
import { db } from "@/lib/db/client";
import { getEligibleEvents } from "@/server/services/certificate.service";
import { enforceRateLimit, getClientIp, RATE_LIMITS } from "@/lib/security/rate-limit";
import { EventCertificateCard } from "@/features/certificates/event-certificate-card";

export const metadata = { title: "Your certificates", robots: { index: false } };

export default async function CertificatesPortalPage({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const sp = await searchParams;
  const email = sp.email?.trim().toLowerCase();

  if (!email) {
    return (
      <PublicShell>
        <Card className="p-5 sm:p-6">
          <h1 className="text-2xl font-semibold tracking-tight">Get your certificate</h1>
          <p className="mt-1 mb-6 text-sm text-muted">Enter your email to see the events you attended.</p>
          <form method="get" className="space-y-4">
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium">Your registered email</label>
              <input
                id="email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                required
                placeholder="you@example.com"
                className="block w-full min-h-12 rounded-lg border border-line bg-white px-3.5 text-base text-ink shadow-xs transition-colors placeholder:text-slate-400 hover:border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
              />
            </div>
            <button
              type="submit"
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg px-4 text-base font-semibold text-white bg-brand shadow-sm shadow-brand/20 hover:bg-brand-hover hover:shadow-md transition-all"
            >
              View my certificates
            </button>
          </form>
        </Card>
      </PublicShell>
    );
  }

  // Rate limit: 20 requests per minute per IP
  const ip = await getClientIp();
  await enforceRateLimit(RATE_LIMITS.certificateAccess, ip);

  // Find participant by email
  const participant = await db.participant.findUnique({
    where: { email },
    select: { id: true, email: true }
  });

  if (!participant) {
    return (
      <PublicShell>
        <Card className="p-5">
          <div className="mb-4 rounded-lg bg-warn-soft border border-warn/20 p-4 text-sm text-warn">
            No certificates found for <strong>{email}</strong>
          </div>
          <p className="text-sm text-muted mb-4">
            Make sure you're using the same email address you registered with.
          </p>
          <a
            href="/certificates"
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold border border-line bg-white text-ink shadow-xs hover:border-brand/35 hover:bg-surface transition-colors"
          >
            Try another email
          </a>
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
          <p className="text-sm text-muted">{participant.email}</p>
        </div>
        <a
          href="/certificates"
          className="inline-flex min-h-9 items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium text-muted hover:bg-surface hover:text-ink transition-colors"
        >
          Not you? Change email
        </a>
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
