import Link from "next/link";
import { PublicShell } from "@/components/public-shell";
import { Card, formatDate, Notice } from "@/components/ui";
import { organizerPath } from "@/lib/qr";
import { consumeRateLimit, getClientIp, RATE_LIMITS } from "@/lib/security/rate-limit";
import { verifyCertificate } from "@/server/services/certificate.service";

export const metadata = { title: "Verify certificate", robots: { index: false } };

const TYPE_LABEL: Record<string, string> = {
  PARTICIPATION: "Participation",
  COMPLETION: "Completion",
  VOLUNTEER: "Volunteer",
  SPEAKER: "Speaker",
  MENTOR: "Mentor",
  ORGANIZER: "Organizer",
  WINNER: "Winner",
};

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-t border-line py-3 first:border-t-0">
      <dt className="text-xs font-medium tracking-wide text-muted uppercase">{label}</dt>
      <dd className="mt-0.5 text-base font-medium break-words">{value}</dd>
    </div>
  );
}

export default async function VerifyPage({ params }: { params: Promise<{ certificateId: string }> }) {
  const { certificateId: raw } = await params;
  const certificateId = decodeURIComponent(raw);

  const limit = await consumeRateLimit(RATE_LIMITS.verify, await getClientIp());
  if (!limit.allowed) {
    return (
      <PublicShell>
        <Card className="p-6">
          <h1 className="text-xl font-semibold">Too many requests</h1>
          <p className="mt-2 text-sm text-muted">Please wait a minute and try again.</p>
        </Card>
        <Link href="/verify" className="mt-4 block text-center text-sm font-medium text-brand underline">
          Back to certificate verification
        </Link>
      </PublicShell>
    );
  }

  const result = await verifyCertificate(certificateId);

  if (!result) {
    return (
      <PublicShell>
        <Card className="border-red-200 p-6">
          <h1 className="text-2xl font-semibold text-bad">Certificate not found</h1>
          <p className="mt-2 text-sm text-muted">
            We could not find a certificate with this ID. Check the ID and try again.
          </p>
          <p className="mt-3 text-sm">
            ID searched: <span className="font-mono break-all">{certificateId}</span>
          </p>
        </Card>
        <Link href="/verify" className="mt-4 block text-center text-sm font-medium text-brand underline">
          Try another certificate ID
        </Link>
      </PublicShell>
    );
  }

  const revoked = result.status === "REVOKED";
  return (
    <PublicShell>
      <Card className={`overflow-hidden ${revoked ? "border-red-300" : "border-green-300"}`}>
        <div className={`px-6 py-5 ${revoked ? "bg-bad-soft" : "bg-ok-soft"}`}>
          <h1 className={`text-2xl font-semibold ${revoked ? "text-bad" : "text-ok"}`}>
            {revoked ? "Certificate Revoked" : "Certificate Verified"}
          </h1>
          {revoked && <p className="mt-1 text-sm text-bad">This certificate is no longer valid.</p>}
        </div>
        <dl className="px-6 py-3">
          <Row label="Participant" value={result.participantName} />
          <Row label="Event" value={result.eventName} />
          <Row label="Certificate type" value={TYPE_LABEL[result.certificateType] ?? result.certificateType} />
          {result.kind === "COMPLETION" && result.daysAttended != null && result.totalDays != null && (
            <Row label="Attended" value={`${result.daysAttended} of ${result.totalDays} days`} />
          )}
          {result.kind === "DAY" && result.dayNumber != null && (result.totalDays ?? 1) > 1 && (
            <Row
              label="Day"
              value={[
                `Day ${result.dayNumber} of ${result.totalDays}`,
                result.dayLabel,
                result.dayDate ? formatDate(result.dayDate) : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            />
          )}
          <div className="border-t border-line py-3">
            <dt className="text-xs font-medium tracking-wide text-muted uppercase">Issued by</dt>
            <dd className="mt-0.5 text-base font-medium break-words">
              {result.issuer.slug ? (
                <Link href={organizerPath(result.issuer.slug)} className="text-brand underline">
                  {result.issuer.name}
                </Link>
              ) : (
                result.issuer.name
              )}
            </dd>
          </div>
          <Row label="Issued" value={formatDate(result.issuedAt)} />
          <Row label="Certificate ID" value={result.certificateId} />
        </dl>
        {result.issuer.suspended && (
          <div className="px-6 pb-4">
            <Notice tone="warn">The organizer who issued this certificate has been suspended from Aitbaar.</Notice>
          </div>
        )}
        <p className="border-t border-line px-6 py-4 text-xs text-muted">
          Aitbaar confirms that this certificate was issued through its platform by the organizer named above, based on
          the attendance they recorded. It does not vouch for the organizer or the event itself.
        </p>
      </Card>
      <Link href="/verify" className="mt-4 block text-center text-sm font-medium text-brand underline">
        Verify another certificate
      </Link>
    </PublicShell>
  );
}
