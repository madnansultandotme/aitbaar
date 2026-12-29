import Link from "next/link";
import type { ReactNode } from "react";
import {
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  FileBadge2,
  QrCode,
  Settings,
  UserCheck,
  Users,
} from "lucide-react";
import { requirePageEventAccess } from "@/lib/auth/authorization";
import { getEventWithStats } from "@/server/services/event.service";
import { ensureOrganizerProfile } from "@/server/services/organizer-profile.service";
import { Badge, ButtonLink, Card, formatDate, ProgressBar } from "@/components/ui";
import { scheduleRangeText } from "@/lib/events/schedule";
import { EventStatusBadge } from "@/features/events/status-badge";
import { EventStatusControls } from "@/features/events/status-controls";
import { ShareLinks } from "@/features/events/share-links";

function OverviewMetricLink({
  href,
  label,
  value,
  hint,
  icon,
}: {
  href: string;
  label: string;
  value: ReactNode;
  hint?: string;
  icon: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="group block rounded-xl border border-line bg-white p-4 transition-[border-color,box-shadow,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-semibold tracking-wider text-muted uppercase">{label}</p>
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand transition-colors duration-150 group-hover:bg-brand group-hover:text-white [&>svg]:size-4">
          {icon}
        </span>
      </div>
      <div className="mt-2 flex items-baseline justify-between gap-2">
        <p className="text-2xl font-bold tracking-tight tabular-nums text-ink sm:text-3xl">{value}</p>
        <ArrowUpRight
          className="size-4 shrink-0 text-muted/60 transition-[color,transform] duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-brand"
          aria-hidden
        />
      </div>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </Link>
  );
}

export default async function EventOverviewPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const user = await requirePageEventAccess(eventId);
  const [{ event, stats }, profile] = await Promise.all([getEventWithStats(user, eventId), ensureOrganizerProfile(user)]);
  const multi = event.days.length > 1;
  const basePath = `/organizer/events/${eventId}`;
  return (
    <div className="space-y-6">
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

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <OverviewMetricLink
          href={`${basePath}/participants`}
          label="Going"
          value={stats.registered}
          icon={<Users aria-hidden />}
          hint={
            stats.pending || stats.waitlist
              ? [stats.pending ? `${stats.pending} pending` : "", stats.waitlist ? `${stats.waitlist} on waitlist` : ""].filter(Boolean).join(" · ")
              : "View guest list"
          }
        />
        <OverviewMetricLink
          href={`${basePath}/attendance`}
          label="Present"
          value={stats.present}
          icon={<UserCheck aria-hidden />}
          hint={multi ? `${stats.attendanceRate}% attended at least one day` : `${stats.attendanceRate}% attendance`}
        />
        {multi ? (
          <OverviewMetricLink
            href={`${basePath}/attendance`}
            label="Attended every day"
            value={stats.attendedAllDays}
            icon={<CalendarDays aria-hidden />}
            hint={`of ${stats.totalDays} days`}
          />
        ) : (
          <OverviewMetricLink
            href={`${basePath}/certificate`}
            label="Eligible"
            value={stats.eligible}
            icon={<CheckCircle2 aria-hidden />}
            hint={stats.eligible === 0 && stats.present > 0 ? "Enable certificates" : "Ready for certificate"}
          />
        )}
        <OverviewMetricLink
          href={`${basePath}/certificate`}
          label="Certificates"
          value={stats.certificates}
          icon={<FileBadge2 aria-hidden />}
          hint={multi ? `${stats.dayCertificates} day, ${stats.completionCertificates} completion` : "Manage certificates"}
        />
      </div>

      <Card className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-semibold tracking-wider text-muted uppercase">Quick actions</h2>
          <div className="flex flex-wrap gap-2">
            <ButtonLink variant="secondary" href={`${basePath}/participants`}>
              <Users className="size-4" aria-hidden /> Participants
            </ButtonLink>
            <ButtonLink variant="secondary" href={`${basePath}/attendance`}>
              <QrCode className="size-4" aria-hidden /> Attendance &amp; QR
            </ButtonLink>
            <ButtonLink variant="secondary" href={`${basePath}/certificate`}>
              <FileBadge2 className="size-4" aria-hidden /> Certificates
            </ButtonLink>
            <ButtonLink variant="secondary" href={`${basePath}/registration`}>
              <ClipboardList className="size-4" aria-hidden /> Registration
            </ButtonLink>
            <ButtonLink variant="secondary" href={`${basePath}/settings`}>
              <Settings className="size-4" aria-hidden /> Settings
            </ButtonLink>
          </div>
        </div>
      </Card>

      {stats.registered > 0 && (
        <Card className="p-4 sm:p-5">
          <div className="mb-2 flex items-center justify-between gap-2 text-sm">
            <span className="font-semibold text-ink">Attendance turnout</span>
            <span className="tabular-nums font-semibold text-brand">{stats.attendanceRate}%</span>
          </div>
          <ProgressBar value={stats.present} max={stats.registered} label="Attendance turnout" />
          <p className="mt-2 text-xs text-muted">
            {stats.present} of {stats.registered} confirmed guest{stats.registered === 1 ? "" : "s"} checked in
          </p>
        </Card>
      )}

      {stats.pending > 0 && (
        <Card className="flex flex-wrap items-center justify-between gap-3 border-amber-200 bg-warn-soft/35 p-5">
          <p className="text-sm text-ink">
            <span className="font-semibold text-warn">{stats.pending} registration{stats.pending === 1 ? "" : "s"}</span> waiting for your approval.
          </p>
          <ButtonLink variant="secondary" href={`/organizer/events/${eventId}/participants?tab=pending`}>Review pending</ButtonLink>
        </Card>
      )}

      {multi && (
        <Card className="p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-ink">Schedule</h2>
            <Link
              href={`${basePath}/attendance`}
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand transition-colors hover:underline"
            >
              Manage check-in <ArrowUpRight className="size-3.5" aria-hidden />
            </Link>
          </div>
          <ol className="divide-y divide-line">
            {event.days.map((d) => {
              const present = stats.perDay.find((x) => x.dayId === d.id)?.present ?? 0;
              return (
                <li key={d.id} className="space-y-2.5 py-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      <span className="font-semibold text-ink">Day {d.dayNumber}</span>
                      {d.label && <span className="text-muted"> · {d.label}</span>}
                      <span className="ml-3 text-muted">
                        {formatDate(d.date)}
                        {d.startTime ? ` · ${d.startTime}${d.endTime ? ` – ${d.endTime}` : ""}` : ""}
                      </span>
                    </span>
                    <span className="flex items-center gap-3">
                      <span className="tabular-nums text-muted">{present} of {stats.registered} present</span>
                      <Badge tone={d.attendanceStatus === "OPEN" ? "ok" : "neutral"} pulse={d.attendanceStatus === "OPEN"} dot={d.attendanceStatus !== "OPEN"}>
                        {d.attendanceStatus === "OPEN" ? "Check-in open" : "Closed"}
                      </Badge>
                    </span>
                  </div>
                  {stats.registered > 0 && (
                    <ProgressBar value={present} max={stats.registered} label={`Day ${d.dayNumber} attendance`} />
                  )}
                </li>
              );
            })}
          </ol>
        </Card>
      )}

      <Card className="p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-ink">Event information</h2>
          <Link
            href={`${basePath}/settings`}
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand transition-colors hover:underline"
          >
            Edit details <ArrowUpRight className="size-3.5" aria-hidden />
          </Link>
        </div>
        <dl className="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted">{multi ? `Dates (${event.days.length} days)` : "Date"}</dt>
            <dd className="mt-0.5 font-medium text-ink">{multi ? scheduleRangeText(event.days[0].date, event.days[event.days.length - 1].date) : formatDate(event.date)}</dd>
          </div>
          {!multi && (
            <div>
              <dt className="text-muted">Time</dt>
              <dd className="mt-0.5 font-medium text-ink">{event.startTime ? `${event.startTime}${event.endTime ? ` – ${event.endTime}` : ""}` : "Not set"}</dd>
            </div>
          )}
          <div>
            <dt className="text-muted">Location</dt>
            <dd className="mt-0.5 font-medium text-ink">{event.location ?? "Not set"}</dd>
          </div>
          <div>
            <dt className="text-muted">Status</dt>
            <dd className="mt-0.5">
              <EventStatusBadge status={event.status} />
            </dd>
          </div>
          {event.description && (
            <div className="sm:col-span-2">
              <dt className="text-muted">Description</dt>
              <dd className="mt-0.5 whitespace-pre-line text-ink/90">{event.description}</dd>
            </div>
          )}
        </dl>
      </Card>

      <Card className="p-5">
        <h2 className="mb-1 text-base font-semibold text-ink">Workflow</h2>
        <p className="mb-4 text-sm text-muted">
          Registration is not attendance. Participants become eligible for a certificate only after their attendance is recorded.
        </p>
        <EventStatusControls eventId={eventId} status={event.status} />
      </Card>
    </div>
  );
}
