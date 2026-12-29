import { CalendarDays, CheckCircle2, FileBadge2, UserCheck, Users } from "lucide-react";
import { requirePageEventAccess } from "@/lib/auth/authorization";
import { getEventWithStats } from "@/server/services/event.service";
import { ensureOrganizerProfile } from "@/server/services/organizer-profile.service";
import { Badge, ButtonLink, Card, formatDate, ProgressBar, StatCard } from "@/components/ui";
import { scheduleRangeText } from "@/lib/events/schedule";
import { EventStatusBadge } from "@/features/events/status-badge";
import { EventStatusControls } from "@/features/events/status-controls";
import { ShareLinks } from "@/features/events/share-links";

export default async function EventOverviewPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const user = await requirePageEventAccess(eventId);
  const [{ event, stats }, profile] = await Promise.all([getEventWithStats(user, eventId), ensureOrganizerProfile(user)]);
  const multi = event.days.length > 1;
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
        <StatCard
          label="Going"
          value={stats.registered}
          icon={<Users />}
          hint={
            stats.pending || stats.waitlist
              ? [stats.pending ? `${stats.pending} pending` : "", stats.waitlist ? `${stats.waitlist} on waitlist` : ""].filter(Boolean).join(" · ")
              : undefined
          }
        />
        <StatCard
          label="Present"
          value={stats.present}
          icon={<UserCheck />}
          hint={multi ? `${stats.attendanceRate}% attended at least one day` : `${stats.attendanceRate}% attendance`}
        />
        {multi ? (
          <StatCard label="Attended every day" value={stats.attendedAllDays} icon={<CalendarDays />} hint={`of ${stats.totalDays} days`} />
        ) : (
          <StatCard label="Eligible" value={stats.eligible} icon={<CheckCircle2 />} hint={stats.eligible === 0 && stats.present > 0 ? "Enable certificates" : undefined} />
        )}
        <StatCard
          label="Certificates"
          value={stats.certificates}
          icon={<FileBadge2 />}
          hint={multi ? `${stats.dayCertificates} day, ${stats.completionCertificates} completion` : undefined}
        />
      </div>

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
          <h2 className="mb-3 text-base font-semibold text-ink">Schedule</h2>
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
        <h2 className="mb-3 text-base font-semibold">Event information</h2>
        <dl className="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted">{multi ? `Dates (${event.days.length} days)` : "Date"}</dt>
            <dd>{multi ? scheduleRangeText(event.days[0].date, event.days[event.days.length - 1].date) : formatDate(event.date)}</dd>
          </div>
          {!multi && (
            <div>
              <dt className="text-muted">Time</dt>
              <dd>{event.startTime ? `${event.startTime}${event.endTime ? ` – ${event.endTime}` : ""}` : "Not set"}</dd>
            </div>
          )}
          <div>
            <dt className="text-muted">Location</dt>
            <dd>{event.location ?? "Not set"}</dd>
          </div>
          <div>
            <dt className="text-muted">Status</dt>
            <dd>
              <EventStatusBadge status={event.status} />
            </dd>
          </div>
          {event.description && (
            <div className="sm:col-span-2">
              <dt className="text-muted">Description</dt>
              <dd className="whitespace-pre-line">{event.description}</dd>
            </div>
          )}
        </dl>
      </Card>

      <Card className="p-5">
        <h2 className="mb-1 text-base font-semibold">Workflow</h2>
        <p className="mb-4 text-sm text-muted">
          Registration is not attendance. Participants become eligible for a certificate only after their attendance is recorded.
        </p>
        <EventStatusControls eventId={eventId} status={event.status} />
      </Card>
    </div>
  );
}
