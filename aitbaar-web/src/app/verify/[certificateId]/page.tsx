import Link from "next/link";
import { PublicShell } from "@/components/public-shell";
import { Card, formatDate, Notice } from "@/components/ui";
import { StatusIndicator, VerificationSeal } from "@/components/visual";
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

function Row({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="border-t border-line/80 py-3.5 first:border-t-0">
      <dt className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">{label}</dt>
      <dd className={`mt-1 text-base font-medium break-words text-ink ${mono ? "font-mono text-sm" : ""}`}>{value}</dd>
    </div>
  );
}

export default async function VerifyPage({ params }: { params: Promise<{ certificateId: string }> }) {
  const { certificateId: raw } = await params;
  const certificateId = decodeURIComponent(raw);

  const limit = await consumeRateLimit(RATE_LIMITS.verify, await getClientIp());
  if (!limit.allowed) {
    return (
      <PublicShell width="max-w-lg">
        <Card className="p-6 text-center sm:p-8">
          <VerificationSeal state="not-found" size="md" className="mx-auto" />
          <h1 className="mt-4 text-xl font-semibold text-ink">Too many requests</h1>
          <p className="mt-2 text-sm text-muted">Please wait a minute and try again.</p>
        </Card>
        <Link href="/verify" className="mt-4 block text-center text-sm font-semibold text-brand underline">
          Back to certificate verification
        </Link>
      </PublicShell>
    );
  }

  const result = await verifyCertificate(certificateId);

  if (!result) {
    return (
      <PublicShell width="max-w-lg">
        <Card className="border-red-200 p-6 text-center sm:p-8 aitbaar-reveal-up">
          <VerificationSeal state="not-found" size="lg" className="mx-auto" />
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-ink">Certificate not found</h1>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted">
            We could not find a certificate with this ID. Double-check the printed code and try again.
          </p>
          <p className="mt-4 rounded-lg border border-line bg-surface px-3 py-2 text-xs text-muted">
            Searched ID: <span className="font-mono font-medium text-ink break-all">{certificateId}</span>
          </p>
        </Card>
        <Link href="/verify" className="mt-4 block text-center text-sm font-semibold text-brand underline">
          Try another certificate ID
        </Link>
      </PublicShell>
    );
  }

  const revoked = result.status === "REVOKED";
  return (
    <PublicShell width="max-w-lg">
      <Card
        className={`overflow-hidden aitbaar-reveal-up aitbaar-card-shadow-lg ${
          revoked ? "border-red-200" : "border-emerald-200"
        }`}
      >
        <div
          className={`flex items-center gap-4 border-b px-6 py-6 ${
            revoked ? "border-red-200 bg-bad-soft/75" : "border-emerald-200 bg-ok-soft/65"
          }`}
        >
          <VerificationSeal state={revoked ? "revoked" : "verified"} size="lg" />
          <div className="min-w-0">
            <StatusIndicator
              tone={revoked ? "revoked" : "verified"}
              label={revoked ? "Revoked" : "Verified"}
            />
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-ink">
              {revoked ? "Certificate Revoked" : "Certificate Valid"}
            </h1>
            <p className={`mt-0.5 text-sm ${revoked ? "text-bad" : "text-muted"}`}>
              {revoked
                ? "This credential is no longer valid."
                : "Matched directly against Aitbaar’s issued record."}
            </p>
          </div>
        </div>

        <dl className="px-6 py-2">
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
          <div className="border-t border-line/80 py-3.5">
            <dt className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">Issued by</dt>
            <dd className="mt-1 text-base font-medium break-words">
              {result.issuer.slug ? (
                <Link href={organizerPath(result.issuer.slug)} className="text-brand underline hover:text-brand-hover">
                  {result.issuer.name}
                </Link>
              ) : (
                result.issuer.name
              )}
            </dd>
          </div>
          <Row label="Issued" value={formatDate(result.issuedAt)} />
          <Row label="Certificate ID" value={result.certificateId} mono />
        </dl>

        {result.issuer.suspended && (
          <div className="px-6 pb-4">
            <Notice tone="warn">The organizer who issued this certificate has been suspended from Aitbaar.</Notice>
          </div>
        )}

        <p className="border-t border-line bg-surface/65 px-6 py-4 text-xs leading-5 text-muted">
          Aitbaar confirms that this certificate was issued through its platform by the organizer named above, based on the attendance they recorded. It does not vouch for the organizer or the event itself.
        </p>
      </Card>
      <Link href="/verify" className="mt-5 block text-center text-sm font-semibold text-brand underline">
        Verify another certificate
      </Link>
    </PublicShell>
  );
}
