import Link from "next/link";
import { requirePageEventAccess } from "@/lib/auth/authorization";
import { getEventWithStats } from "@/server/services/event.service";
import { listTemplates } from "@/server/services/template.service";
import { completionOffered } from "@/lib/certificates/completion";
import { Badge, ButtonLink, Card, StatCard } from "@/components/ui";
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

  return (
    <div className="space-y-8">
      {multi ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Day certificates" value={stats.dayCertificates} hint={`${stats.eligible} people can get one`} />
          <StatCard label="Completion eligible" value={stats.completionEligible} hint="Can generate it now" />
          <StatCard label="Completion issued" value={stats.completionCertificates} />
          <StatCard label="Attended every day" value={stats.attendedAllDays} hint={`of ${totalDays} days`} />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          <StatCard label="Eligible" value={stats.eligible} hint="Registered and present" />
          <StatCard label="Generated" value={stats.certificates} />
          <StatCard label="Not yet generated" value={Math.max(0, stats.eligible - stats.certificates)} />
        </div>
      )}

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
      </Card>

      {used.length > 0 && (
        <Card className="p-5">
          <h2 className="mb-2 text-base font-semibold">Templates in use</h2>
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
        </Card>
      )}
      <p className="text-sm text-muted">
        Participants generate their own certificates at <Link href="/certificates" className="font-medium text-brand underline">/certificates</Link>. Certificates are not bulk-generated.
      </p>
    </div>
  );
}
