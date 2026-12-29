import Link from "next/link";
import { requirePageEventAccess } from "@/lib/auth/authorization";
import { getEventWithStats } from "@/server/services/event.service";
import { listTemplates } from "@/server/services/template.service";
import { completionOffered } from "@/lib/certificates/completion";
import { Badge, ButtonLink, Card, ProgressBar } from "@/components/ui";
import { EmptyStateIllustration } from "@/components/visual";
import { CertificateSettingsForm } from "@/features/events/certificate-settings-form";

export const metadata = { title: "Certificate" };

export default async function EventCertificatePage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const user = await requirePageEventAccess(eventId);
  const [{ event, stats }, templates] = await Promise.all([getEventWithStats(user, eventId), listTemplates(user)]);
  const totalDays = event.days.length;
  const multi = completionOffered(totalDays);
  const used = [event.certificateTemplate, event.completionTemplate].filter((t): t is { id: string; name: string } => Boolean(t));

  // Fetch day-specific certificate templates
  const days = event.days.map((d) => ({
    id: d.id,
    dayNumber: d.dayNumber,
    label: d.label,
    templateId: d.certificateTemplate?.templateId ?? null,
  }));

  const funnelMax = Math.max(stats.registered, stats.present, stats.eligible, stats.certificates, 1);

  return (
    <div className="space-y-6">
      <Card className="p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-ink">Certificate progress</h2>
          <p className="text-xs text-muted">
            {stats.eligible > 0
              ? `${Math.round((stats.certificates / stats.eligible) * 100)}% of eligible attendees claimed`
              : "Eligibility is determined by confirmed attendance"}
          </p>
        </div>

        <div className="space-y-3">
          {(multi
            ? [
                { label: "Registered", value: stats.registered, note: "Confirmed going" },
                { label: "Attended every day", value: stats.attendedAllDays, note: `of ${totalDays} days` },
                { label: "Day certificate eligible", value: stats.eligible, note: `${stats.dayCertificates} issued` },
                { label: "Completion eligible", value: stats.completionEligible, note: `${stats.completionCertificates} issued` },
              ]
            : [
                { label: "Registered", value: stats.registered, note: "Confirmed going" },
                { label: "Present", value: stats.present, note: stats.registered > 0 ? `${stats.attendanceRate}% of registered` : "Verified attendance" },
                { label: "Eligible", value: stats.eligible, note: "Registered and present" },
                { label: "Generated", value: stats.certificates, note: `${Math.max(0, stats.eligible - stats.certificates)} remaining` },
              ]
          ).map((row) => (
            <div key={row.label} className="space-y-1">
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className="font-semibold text-ink">{row.label}</span>
                <span className="tabular-nums text-muted">
                  <strong className="text-sm font-bold text-ink">{row.value}</strong> · {row.note}
                </span>
              </div>
              <ProgressBar value={row.value} max={Math.max(funnelMax, row.value, 1)} label={`${row.label}: ${row.value}`} />
            </div>
          ))}
        </div>
      </Card>

      <Card className="p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold">What participants can earn</h2>
          <div className="flex flex-wrap gap-2">
            <Badge tone={event.certificateEnabled ? "ok" : "neutral"} dot>{multi ? "Day certificates" : "Certificate"} {event.certificateEnabled ? "on" : "off"}</Badge>
            {multi && <Badge tone={event.completionEnabled ? "ok" : "neutral"} dot>Completion {event.completionEnabled ? "on" : "off"}</Badge>}
          </div>
        </div>
        {templates.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line bg-surface/40 px-6 py-10 text-center">
            <EmptyStateIllustration variant="certificates" className="mb-3" />
            <p className="text-base font-semibold text-ink">No certificate templates</p>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-muted">
              Create a template with a background image and a positioned name field, then select it here.
            </p>
            <div className="mt-5 flex justify-center">
              <ButtonLink href="/organizer/templates/new">Create a template</ButtonLink>
            </div>
          </div>
        ) : (
          <CertificateSettingsForm
            eventId={eventId}
            totalDays={totalDays}
            day={{ enabled: event.certificateEnabled, templateId: event.certificateTemplateId }}
            completion={{ enabled: event.completionEnabled, templateId: event.completionTemplateId, minDays: event.completionMinDays }}
            templates={templates.map((t) => ({ id: t.id, name: t.name }))}
            days={days}
          />
        )}
        {used.length > 0 && (
          <div className="mt-6 border-t border-line pt-5">
            <h3 className="mb-2 text-sm font-semibold text-ink">Templates in use</h3>
            <ul className="space-y-1 text-sm text-muted">
              {event.certificateTemplate && (
                <li>
                  {multi ? "Day certificates" : "Certificate"}: <span className="font-medium text-ink">{event.certificateTemplate.name}</span>
                </li>
              )}
              {event.completionTemplate && (
                <li>
                  Completion: <span className="font-medium text-ink">{event.completionTemplate.name}</span>
                </li>
              )}
            </ul>
            <div className="mt-3 flex flex-wrap gap-2">
              {used.map((t) => (
                <ButtonLink key={t.id} variant="secondary" href={`/organizer/templates/${t.id}`}>Edit “{t.name}”</ButtonLink>
              ))}
              <ButtonLink variant="secondary" href={`/organizer/certificates?event=${eventId}`}>View issued certificates</ButtonLink>
            </div>
          </div>
        )}
      </Card>
      <p className="text-sm text-muted">
        Participants generate their own certificates at <Link href="/certificates" className="font-medium text-brand underline">/certificates</Link>. Certificates are not bulk-generated.
      </p>
    </div>
  );
}
