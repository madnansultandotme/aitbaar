import Link from "next/link";
import { ArrowRight, ChevronDown, ChevronRight, History, Info, Settings2, Share2 } from "lucide-react";
import { requirePageEventAccess } from "@/lib/auth/authorization";
import { db } from "@/lib/db/client";
import { getEventWithStats } from "@/server/services/event.service";
import { ensureOrganizerProfile } from "@/server/services/organizer-profile.service";
import { Badge, ButtonLink, Card, formatDate, formatDateTime, ProgressBar } from "@/components/ui";
import { scheduleRangeText } from "@/lib/events/schedule";
import { EventStatusControls } from "@/features/events/status-controls";
import { ShareLinks } from "@/features/events/share-links";
import { EventJourney } from "@/features/events/event-journey";
import type { AuditAction } from "@/generated/prisma/client";

const ACTIVITY_LABELS: Partial<Record<AuditAction, string>> = {
  EVENT_CREATED: "Event created",
  EVENT_UPDATED: "Event updated",
  CSV_IMPORTED: "Participants imported from CSV",
  ATTENDANCE_OPENED: "Check-in opened",
  ATTENDANCE_CLOSED: "Check-in closed",
  ATTENDANCE_MANUALLY_UPDATED: "Attendance updated manually",
  ATTENDANCE_SELF_CHECKED_IN: "Attendee checked in",
  CERTIFICATE_GENERATED: "Certificate generated",
  CERTIFICATE_REVOKED: "Certificate revoked",
  REGISTRATION_SUBMITTED: "New registration submitted",
  REGISTRATION_STATUS_CHANGED: "Registration status updated",
  REGISTRATION_CANCELLED: "Registration cancelled",
  REGISTRATION_SETTINGS_UPDATED: "Registration settings updated",
  TICKET_TYPE_UPDATED: "Ticket types updated",
  REGISTRATION_GUEST_UPDATED: "Guest details updated",
  REGISTRATION_REMOVED: "Participant removed",
};

function healthLabel(pct: number): { label: string; tone: "ok" | "brand" | "warn" } {
  if (pct >= 75) return { label: "Strong", tone: "ok" };
  if (pct >= 40) return { label: "Moderate", tone: "brand" };
  return { label: "Low", tone: "warn" };
}

export default async function EventOverviewPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const user = await requirePageEventAccess(eventId);
  const [{ event, stats }, profile, activity] = await Promise.all([
    getEventWithStats(user, eventId),
    ensureOrganizerProfile(user),
    db.auditLog.findMany({
      where: { entityType: "Event", entityId: eventId },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: { id: true, action: true, createdAt: true },
    }),
  ]);
  const multi = event.days.length > 1;
  const basePath = `/organizer/events/${eventId}`;

  const isDraft = event.status === "DRAFT";
  const isCompleted = event.status === "COMPLETED";
  const isLive = event.attendanceStatus === "OPEN" || event.status === "ATTENDANCE_OPEN";

  // Single honest attention banner derived strictly from real event state
  const attention =
    stats.pending > 0
      ? {
          tone: "warn" as const,
          title: `${stats.pending} registration${stats.pending === 1 ? "" : "s"} waiting for review`,
          detail: "Approve or decline pending requests so attendees know their status.",
          cta: "Review pending",
          href: `${basePath}/participants?tab=pending`,
        }
      : isDraft
        ? {
            tone: "brand" as const,
            title: "Your event is still a draft",
            detail: "Publish it below when you are ready for guests to view the page and register.",
            cta: "Open registration",
            href: `${basePath}/registration`,
          }
        : isLive
          ? {
              tone: "ok" as const,
              title: "Check-in is open right now",
              detail: `${stats.present} of ${stats.registered} confirmed guest${stats.registered === 1 ? "" : "s"} have checked in.`,
              cta: "Open check-in screen",
              href: `${basePath}/checkin`,
            }
          : isCompleted && stats.present > 0 && !event.certificateEnabled
            ? {
                tone: "brand" as const,
                title: `${stats.present} attendee${stats.present === 1 ? "" : "s"} checked in`,
                detail: "Turn on certificates so eligible attendees can claim theirs.",
                cta: "Configure certificates",
                href: `${basePath}/certificate`,
              }
            : null;

  const capacityPct =
    event.registrationCapacity && event.registrationCapacity > 0
      ? Math.min(100, Math.round((stats.registered / event.registrationCapacity) * 100))
      : null;
  const certRate = stats.eligible > 0 ? Math.min(100, Math.round((stats.certificates / stats.eligible) * 100)) : null;
  const eligiblePctOfPresent = stats.present > 0 ? Math.min(100, Math.round((stats.eligible / stats.present) * 100)) : null;
  const funnelMax = Math.max(stats.registered, stats.present, stats.eligible, stats.certificates, 1);

  // Real data-derived micro-insight (zero fabricated interpretation)
  const insight =
    stats.registered > 0 && stats.present > 0
      ? `${stats.attendanceRate}% of confirmed guests checked in${
          eligiblePctOfPresent !== null && stats.eligible > 0
            ? `, and ${eligiblePctOfPresent}% of attendees are eligible for certificates.`
            : "."
        }`
      : stats.registered > 0
        ? `${stats.registered} confirmed guest${stats.registered === 1 ? " is" : "s are"} registered and ready for check-in.`
        : null;

  const healthRows = [
    capacityPct !== null
      ? {
          key: "registration",
          title: "Registration capacity",
          value: capacityPct,
          ...healthLabel(capacityPct),
          detail: `${stats.registered} of ${event.registrationCapacity} spots confirmed.`,
          why: "Capacity limits new Going confirmations once filled.",
        }
      : null,
    stats.registered > 0
      ? {
          key: "attendance",
          title: "Attendance rate",
          value: stats.attendanceRate,
          ...healthLabel(stats.attendanceRate),
          detail: `${stats.present} of ${stats.registered} confirmed guest${stats.registered === 1 ? "" : "s"} checked in.`,
          why: "Calculated strictly from confirmed registrations marked Present.",
        }
      : null,
    certRate !== null
      ? {
          key: "certificates",
          title: "Certificates claimed",
          value: certRate,
          ...healthLabel(certRate),
          detail: `${stats.certificates} of ${stats.eligible} eligible attendee${stats.eligible === 1 ? "" : "s"} generated a certificate.`,
          why: "Attendees claim their own certificate at /certificates after confirmed attendance.",
        }
      : null,
  ].filter((r): r is NonNullable<typeof r> => r !== null);

  return (
    <div className="space-y-6">
      {/* 1. Interactive Event Journey with contextual "why" */}
      <EventJourney
        eventId={event.id}
        status={event.status}
        attendanceStatus={event.attendanceStatus}
        registered={stats.registered}
        present={stats.present}
        eligible={stats.eligible}
        certificates={stats.certificates}
      />

      {/* 2. What needs attention right now */}
      {attention && (
        <section
          aria-label="Needs attention"
          className={`flex flex-col justify-between gap-4 rounded-xl border p-4 sm:flex-row sm:items-center sm:p-5 ${
            attention.tone === "warn"
              ? "border-amber-200 bg-warn-soft/35"
              : attention.tone === "ok"
                ? "border-emerald-200 bg-ok-soft/30"
                : "border-brand-border bg-brand-soft/35"
          }`}
        >
          <div className="min-w-0">
            <p className="text-sm font-bold text-ink">{attention.title}</p>
            <p className="mt-0.5 text-sm text-muted">{attention.detail}</p>
          </div>
          <ButtonLink variant="secondary" href={attention.href} className="shrink-0">
            {attention.cta} <ArrowRight className="size-4" aria-hidden />
          </ButtonLink>
        </section>
      )}

      {/* 3. Visual Event Funnel + Micro-insight */}
      <section aria-labelledby="funnel-heading" className="grid gap-5 lg:grid-cols-5">
        <Card className="p-5 lg:col-span-3">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 id="funnel-heading" className="text-sm font-bold text-ink">
              Event funnel
            </h2>
            {isCompleted && <Badge tone="neutral">Finalized</Badge>}
          </div>

          {stats.registered === 0 && stats.present === 0 ? (
            <p className="py-6 text-sm text-muted">
              Your event funnel will fill in once participants register and check in.
            </p>
          ) : (
            <div className="space-y-3.5">
              {[
                { label: "Registered", value: stats.registered, href: `${basePath}/participants`, note: event.registrationCapacity ? `of ${event.registrationCapacity} capacity` : "Confirmed going" },
                { label: "Attended", value: stats.present, href: `${basePath}/attendance`, note: stats.registered > 0 ? `${stats.attendanceRate}% of registered` : "Marked present" },
                { label: "Eligible", value: stats.eligible, href: `${basePath}/certificate`, note: stats.present > 0 ? `${eligiblePctOfPresent}% of attended` : "For certificates" },
                { label: "Issued", value: stats.certificates, href: `${basePath}/certificate`, note: stats.eligible > 0 && certRate !== null ? `${certRate}% of eligible` : "Generated" },
              ].map((step) => (
                <Link
                  key={step.label}
                  href={step.href}
                  className="group block space-y-1.5 rounded-lg border border-transparent p-2 -mx-2 transition-colors hover:border-line hover:bg-surface/70 focus-visible:outline-2 focus-visible:outline-brand"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 font-semibold text-ink underline decoration-line underline-offset-4 transition-colors group-hover:text-brand group-hover:decoration-brand">
                      {step.label}
                      <ChevronRight className="size-3.5 text-brand/60 transition-colors group-hover:text-brand" aria-hidden />
                    </span>
                    <span className="tabular-nums text-muted">
                      <strong className="text-sm font-bold text-ink">{step.value}</strong> · {step.note}
                    </span>
                  </div>
                  <ProgressBar value={step.value} max={funnelMax} label={`${step.label}: ${step.value}`} />
                </Link>
              ))}
            </div>
          )}

          {insight && (
            <p className="mt-4 flex items-start gap-2 border-t border-line/70 pt-3.5 text-xs text-muted">
              <Info className="mt-0.5 size-3.5 shrink-0 text-brand" aria-hidden />
              <span>{insight}</span>
            </p>
          )}
        </Card>

        {/* Interactive Event Health */}
        <Card className="p-5 lg:col-span-2">
          <h2 className="mb-3 text-sm font-bold text-ink">Event health</h2>
          {healthRows.length === 0 ? (
            <p className="py-6 text-sm text-muted">
              Health indicators appear once registrations or attendance are recorded.
            </p>
          ) : (
            <div className="divide-y divide-line/80">
              {healthRows.map((row) => (
                <details key={row.key} className="group py-2.5 first:pt-0 last:pb-0">
                  <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between gap-2 focus-visible:outline-2 focus-visible:outline-brand">
                    <span className="text-sm font-medium text-ink">{row.title}</span>
                    <span className="flex items-center gap-2">
                      <Badge tone={row.tone} dot>{row.label}</Badge>
                      <ChevronDown className="size-3.5 text-muted transition-transform duration-150 group-open:rotate-180" aria-hidden />
                    </span>
                  </summary>
                  <div className="space-y-1 pt-2 pb-1 text-xs leading-5 text-muted">
                    <p className="font-semibold tabular-nums text-ink">{row.value}%</p>
                    <p className="font-medium text-ink/90">{row.detail}</p>
                    <p>{row.why}</p>
                  </div>
                </details>
              ))}
            </div>
          )}
        </Card>
      </section>

      {/* 4. Multi-day visual schedule */}
      {multi && (
        <section aria-labelledby="schedule-heading">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 id="schedule-heading" className="text-xs font-semibold tracking-[0.14em] text-muted uppercase">
              Multi-day progress
            </h2>
            <Link href={`${basePath}/attendance`} className="text-xs font-semibold text-brand underline decoration-brand/35 underline-offset-4 transition-colors hover:decoration-brand">
              Manage check-in
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {event.days.map((d) => {
              const present = stats.perDay.find((x) => x.dayId === d.id)?.present ?? 0;
              const open = d.attendanceStatus === "OPEN";
              return (
                <div key={d.id} className="space-y-2 rounded-xl border border-line bg-white p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold tracking-wider text-ink uppercase">
                      Day {d.dayNumber}
                    </span>
                    <Badge tone={open ? "ok" : "neutral"} pulse={open} dot={!open}>
                      {open ? "Live" : "Closed"}
                    </Badge>
                  </div>
                  {d.label && <p className="truncate text-sm font-semibold text-ink">{d.label}</p>}
                  <p className="text-xs text-muted">
                    {formatDate(d.date)}
                    {d.startTime ? ` · ${d.startTime}${d.endTime ? ` – ${d.endTime}` : ""}` : ""}
                  </p>
                  <p className="text-xs font-semibold tabular-nums text-ink">
                    {present} / {stats.registered} present
                  </p>
                  {stats.registered > 0 && (
                    <ProgressBar value={present} max={stats.registered} label={`Day ${d.dayNumber} attendance`} />
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 5. Progressive disclosure: Share links & QR (open when live/published) */}
      <details open={!isDraft && !isCompleted} className="group rounded-xl border border-line bg-white">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-5 py-3.5 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand">
          <span className="inline-flex items-center gap-2 text-sm font-semibold text-ink">
            <Share2 className="size-4 text-brand" aria-hidden />
            Share links &amp; check-in QR
          </span>
          <ChevronDown className="size-4 text-muted transition-transform duration-200 group-open:rotate-180" aria-hidden />
        </summary>
        <div className="border-t border-line bg-surface/35 p-4">
          <ShareLinks
            eventId={event.id}
            eventSlug={event.slug}
            attendanceToken={event.attendanceToken}
            organizerSlug={profile.slug}
            status={event.status}
            attendanceOpen={event.attendanceStatus === "OPEN"}
            checkInMode={event.checkInMode}
            days={event.days.map((d) => ({
              id: d.id,
              dayNumber: d.dayNumber,
              label: d.label,
              attendanceStatus: d.attendanceStatus,
              attendanceToken: d.attendanceToken,
            }))}
          />
        </div>
      </details>

      {/* 6. Progressive disclosure: Event details & Workflow controls (open on draft) */}
      <details open={isDraft} className="group rounded-xl border border-line bg-white">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-5 py-3.5 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand">
          <span className="inline-flex items-center gap-2 text-sm font-semibold text-ink">
            <Settings2 className="size-4 text-brand" aria-hidden />
            Event details &amp; workflow status
          </span>
          <ChevronDown className="size-4 text-muted transition-transform duration-200 group-open:rotate-180" aria-hidden />
        </summary>
        <div className="space-y-6 border-t border-line p-5">
          <div>
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-ink">Information</h3>
              <Link href={`${basePath}/settings`} className="text-xs font-semibold text-brand underline decoration-brand/35 underline-offset-4 transition-colors hover:decoration-brand">
                Edit details
              </Link>
            </div>
            <dl className="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
              {multi ? (
                <div>
                  <dt className="text-xs text-muted">Schedule ({event.days.length} days)</dt>
                  <dd className="mt-0.5 font-medium text-ink">
                    {scheduleRangeText(event.days[0].date, event.days[event.days.length - 1].date)}
                  </dd>
                </div>
              ) : (
                <div>
                  <dt className="text-xs text-muted">Time</dt>
                  <dd className="mt-0.5 font-medium text-ink">
                    {event.startTime ? `${event.startTime}${event.endTime ? ` – ${event.endTime}` : ""}` : "Not set"}
                  </dd>
                </div>
              )}
              <div>
                <dt className="text-xs text-muted">Location</dt>
                <dd className="mt-0.5 font-medium text-ink">{event.location ?? "Not set"}</dd>
              </div>
              {event.description && (
                <div className="sm:col-span-2">
                  <dt className="text-xs text-muted">Description</dt>
                  <dd className="mt-0.5 whitespace-pre-line text-ink/90">{event.description}</dd>
                </div>
              )}
            </dl>
          </div>

          <div className="border-t border-line pt-5">
            <h3 className="mb-1 text-sm font-semibold text-ink">Workflow status</h3>
            <p className="mb-4 text-xs text-muted">
              Registration is not attendance. Participants become eligible for a certificate only after their attendance is recorded.
            </p>
            <EventStatusControls eventId={eventId} status={event.status} />
          </div>
        </div>
      </details>

      {/* 7. Real Event Activity Timeline (from existing AuditLog only) */}
      {activity.length > 0 && (
        <details className="group rounded-xl border border-line bg-white">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-5 py-3.5 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand">
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-ink">
              <History className="size-4 text-brand" aria-hidden />
              Recent activity
              <span className="rounded-full bg-surface px-2 py-0.5 text-[11px] font-semibold tabular-nums text-muted">
                {activity.length}
              </span>
            </span>
            <ChevronDown className="size-4 text-muted transition-transform duration-200 group-open:rotate-180" aria-hidden />
          </summary>
          <ol className="divide-y divide-line/70 border-t border-line px-5 py-2">
            {activity.map((entry) => (
              <li key={entry.id} className="flex items-center justify-between gap-4 py-2.5 text-xs">
                <span className="flex items-center gap-2.5 font-medium text-ink">
                  <span className="size-1.5 shrink-0 rounded-full bg-brand" aria-hidden />
                  {ACTIVITY_LABELS[entry.action] ?? entry.action.replace(/_/g, " ").toLowerCase()}
                </span>
                <span className="shrink-0 tabular-nums text-muted">
                  {formatDateTime(entry.createdAt)}
                </span>
              </li>
            ))}
          </ol>
        </details>
      )}
    </div>
  );
}
