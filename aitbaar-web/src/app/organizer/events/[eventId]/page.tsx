import Link from "next/link";
import { ArrowRight, ChevronDown, Share2, Settings2 } from "lucide-react";
import { requirePageEventAccess } from "@/lib/auth/authorization";
import { getEventWithStats } from "@/server/services/event.service";
import { ensureOrganizerProfile } from "@/server/services/organizer-profile.service";
import { Badge, ButtonLink, Card, formatDate, ProgressBar } from "@/components/ui";
import { scheduleRangeText } from "@/lib/events/schedule";
import { EventStatusBadge } from "@/features/events/status-badge";
import { EventStatusControls } from "@/features/events/status-controls";
import { ShareLinks } from "@/features/events/share-links";
import { EventJourney } from "@/features/events/event-journey";

export default async function EventOverviewPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const user = await requirePageEventAccess(eventId);
  const [{ event, stats }, profile] = await Promise.all([
    getEventWithStats(user, eventId),
    ensureOrganizerProfile(user),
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

  return (
    <div className="space-y-6">
      {/* 1. Interactive Event Journey */}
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
          <ButtonLink variant={attention.tone === "ok" ? "primary" : "secondary"} href={attention.href} className="shrink-0">
            {attention.cta} <ArrowRight className="size-4" aria-hidden />
          </ButtonLink>
        </section>
      )}

      {/* 3. Narrative Event Snapshot & Health */}
      <section aria-labelledby="snapshot-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="snapshot-heading" className="text-xs font-semibold tracking-[0.14em] text-muted uppercase">
            Event snapshot
          </h2>
          {isCompleted && stats.registered > 0 && (
            <p className="text-xs text-muted">
              Reached {stats.registered} registered and engaged {stats.present} attendees.
            </p>
          )}
        </div>

        {/* Connected inline narrative flow */}
        <div className="grid grid-cols-2 divide-y divide-line overflow-hidden rounded-xl border border-line bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <Link href={`${basePath}/participants`} className="group px-5 py-4 transition-colors hover:bg-brand-soft/20">
            <p className="text-xs font-medium text-muted">Registered</p>
            <p className="mt-1 text-2xl font-bold tracking-tight tabular-nums text-ink group-hover:text-brand">
              {stats.registered}
            </p>
            <p className="mt-0.5 text-xs text-muted">
              {event.registrationCapacity ? `of ${event.registrationCapacity} capacity` : "Confirmed going"}
            </p>
          </Link>
          <Link href={`${basePath}/attendance`} className="group px-5 py-4 transition-colors hover:bg-brand-soft/20">
            <p className="text-xs font-medium text-muted">Attended</p>
            <p className="mt-1 text-2xl font-bold tracking-tight tabular-nums text-ink group-hover:text-brand">
              {stats.present}
            </p>
            <p className="mt-0.5 text-xs text-muted">
              {multi ? `${stats.attendedAllDays} attended all days` : `${stats.absent} not checked in`}
            </p>
          </Link>
          <Link href={`${basePath}/attendance`} className="group px-5 py-4 transition-colors hover:bg-brand-soft/20">
            <p className="text-xs font-medium text-muted">Attendance</p>
            <p className="mt-1 text-2xl font-bold tracking-tight tabular-nums text-ink group-hover:text-brand">
              {stats.registered > 0 ? `${stats.attendanceRate}%` : "—"}
            </p>
            <p className="mt-0.5 text-xs text-muted">Verified turnout</p>
          </Link>
          <Link href={`${basePath}/certificate`} className="group px-5 py-4 transition-colors hover:bg-brand-soft/20">
            <p className="text-xs font-medium text-muted">Certificates</p>
            <p className="mt-1 text-2xl font-bold tracking-tight tabular-nums text-ink group-hover:text-brand">
              {stats.certificates}
            </p>
            <p className="mt-0.5 text-xs text-muted">
              {stats.eligible > 0 ? `of ${stats.eligible} eligible` : "Issued"}
            </p>
          </Link>
        </div>

        {/* Event Health visual bars — strictly from real metrics */}
        {(capacityPct !== null || stats.registered > 0 || certRate !== null) && (
          <Card className="p-5">
            <h3 className="mb-3 text-sm font-semibold text-ink">Event health</h3>
            <div className="space-y-3">
              {capacityPct !== null && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-muted">Registration capacity</span>
                    <span className="font-semibold tabular-nums text-ink">
                      {stats.registered} / {event.registrationCapacity} ({capacityPct}%)
                    </span>
                  </div>
                  <ProgressBar value={stats.registered} max={event.registrationCapacity ?? 1} label="Registration capacity" />
                </div>
              )}
              {stats.registered > 0 && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-muted">Attendance rate</span>
                    <span className="font-semibold tabular-nums text-ink">{stats.attendanceRate}%</span>
                  </div>
                  <ProgressBar value={stats.present} max={stats.registered} label="Attendance rate" />
                </div>
              )}
              {certRate !== null && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-muted">Certificates claimed</span>
                    <span className="font-semibold tabular-nums text-ink">
                      {stats.certificates} / {stats.eligible} ({certRate}%)
                    </span>
                  </div>
                  <ProgressBar value={stats.certificates} max={stats.eligible} label="Certificates claimed" />
                </div>
              )}
            </div>
          </Card>
        )}
      </section>

      {/* 4. Multi-day visual schedule */}
      {multi && (
        <section aria-labelledby="schedule-heading">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 id="schedule-heading" className="text-xs font-semibold tracking-[0.14em] text-muted uppercase">
              Multi-day progress
            </h2>
            <Link href={`${basePath}/attendance`} className="text-xs font-semibold text-brand hover:underline">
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
        <div className="border-t border-line p-4 sm:p-5">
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
              <Link href={`${basePath}/settings`} className="text-xs font-semibold text-brand hover:underline">
                Edit details
              </Link>
            </div>
            <dl className="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted">{multi ? `Dates (${event.days.length} days)` : "Date"}</dt>
                <dd className="mt-0.5 font-medium text-ink">
                  {multi ? scheduleRangeText(event.days[0].date, event.days[event.days.length - 1].date) : formatDate(event.date)}
                </dd>
              </div>
              {!multi && (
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
              <div>
                <dt className="text-xs text-muted">Status</dt>
                <dd className="mt-0.5">
                  <EventStatusBadge status={event.status} />
                </dd>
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
    </div>
  );
}
