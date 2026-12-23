import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { requirePageAdmin } from "@/lib/auth/authorization";
import { AppError } from "@/lib/errors";
import { getAdminEventDetail } from "@/server/services/organizer.service";
import { eventPublicPath } from "@/lib/qr";
import { scheduleRangeText } from "@/lib/events/schedule";
import { PUBLIC_EVENT_STATUSES } from "@/lib/public-pages";
import { Badge, BackLink, ButtonLink, Card, EmptyState, formatDate, formatDateTime, PageHeader, StatCard } from "@/components/ui";
import { EventStatusBadge } from "@/features/events/status-badge";

export const metadata = { title: "Event" };

export default async function AdminEventDetailPage({ params }: { params: Promise<{ eventId: string }> }) {
  const admin = await requirePageAdmin();
  const { eventId } = await params;
  const detail = await getAdminEventDetail(admin, eventId).catch((e) => {
    if (e instanceof AppError) return null;
    throw e;
  });
  if (!detail) notFound();
  const { event, stats, activity } = detail;
  const owner = event.createdBy;
  const multi = event.days.length > 1;
  const publicLive =
    PUBLIC_EVENT_STATUSES.includes(event.status) && !owner.suspendedAt && Boolean(owner.organizerProfile);

  return (
    <>
      <BackLink href="/admin/events">All events</BackLink>
      <PageHeader
        title={event.name}
        description={`${multi ? scheduleRangeText(event.days[0].date, event.days[event.days.length - 1].date) : formatDate(event.date)}${event.location ? ` · ${event.location}` : ""}`}
        actions={
          publicLive && owner.organizerProfile ? (
            <ButtonLink variant="secondary" href={eventPublicPath(owner.organizerProfile.slug, event.slug)} target="_blank" rel="noreferrer">
              <ExternalLink className="size-4" aria-hidden /> Public page
            </ButtonLink>
          ) : undefined
        }
      />

      <div className="mb-6 flex flex-wrap items-center gap-2">
        <EventStatusBadge status={event.status} />
        <Badge tone={event.attendanceStatus === "OPEN" ? "ok" : "neutral"}>
          {event.attendanceStatus === "OPEN" ? "Check-in open" : "Check-in closed"}
        </Badge>
        <Badge tone={event.certificateEnabled ? "ok" : "neutral"}>
          {event.certificateEnabled ? "Day certificates on" : "Day certificates off"}
        </Badge>
        {multi && (
          <Badge tone={event.completionEnabled ? "ok" : "neutral"}>
            {event.completionEnabled
              ? `Completion certificate on (${event.completionMinDays ? `${event.completionMinDays} of ${event.days.length} days` : "every day"})`
              : "Completion certificate off"}
          </Badge>
        )}
        <Badge>{event.checkInMode === "DAY_LINKS" ? "Link per day" : "One check-in link"}</Badge>
        {owner.suspendedAt && <Badge tone="bad">Organizer suspended</Badge>}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Registered" value={stats.registered} />
        <StatCard label="Present" value={stats.present} hint={multi ? "At least one day" : `${stats.attendanceRate}% attendance`} />
        {multi ? (
          <StatCard label="Attended every day" value={stats.attendedAllDays} hint={`of ${stats.totalDays} days`} />
        ) : (
          <StatCard label="Eligible" value={stats.eligible} />
        )}
        <StatCard
          label="Certificates"
          value={stats.certificates}
          hint={multi ? `${stats.dayCertificates} day, ${stats.completionCertificates} completion` : undefined}
        />
      </div>

      {multi && (
        <Card className="mt-8 p-5">
          <h2 className="mb-3 text-base font-semibold">Schedule</h2>
          <ol className="divide-y divide-line">
            {event.days.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <span>
                  <span className="font-medium">Day {d.dayNumber}</span>
                  {d.label && <span className="text-muted"> · {d.label}</span>}
                  <span className="ml-3 text-muted">{formatDate(d.date)}</span>
                </span>
                <span className="flex items-center gap-3">
                  <span className="tabular-nums text-muted">
                    {stats.perDay.find((x) => x.dayId === d.id)?.present ?? 0} of {stats.registered} present
                  </span>
                  <Badge tone={d.attendanceStatus === "OPEN" ? "ok" : "neutral"}>{d.attendanceStatus === "OPEN" ? "Check-in open" : "Closed"}</Badge>
                </span>
              </li>
            ))}
          </ol>
        </Card>
      )}

      <Card className="mt-8 p-5">
        <h2 className="mb-3 text-base font-semibold">Details</h2>
        <dl className="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted">Organizer</dt>
            <dd>
              <Link href={`/admin/organizers/${owner.id}`} className="font-medium text-brand underline">{owner.name}</Link>
              <span className="text-muted"> · {owner.email}</span>
            </dd>
          </div>
          <div>
            <dt className="text-muted">Certificate template</dt>
            <dd>{event.certificateTemplate?.name ?? "None"}</dd>
          </div>
          {!multi && (
            <div>
              <dt className="text-muted">Time</dt>
              <dd>{event.startTime ? `${event.startTime}${event.endTime ? ` – ${event.endTime}` : ""}` : "Not set"}</dd>
            </div>
          )}
          <div>
            <dt className="text-muted">Created</dt>
            <dd>{formatDateTime(event.createdAt)}</dd>
          </div>
          {event.description && (
            <div className="sm:col-span-2">
              <dt className="text-muted">Description</dt>
              <dd className="whitespace-pre-line">{event.description}</dd>
            </div>
          )}
        </dl>
        <p className="mt-4 text-sm text-muted">
          The check-in link is private to the organizer and is not shown here. To review certificates for this event, open{" "}
          <Link href={`/admin/certificates?event=${event.id}`} className="font-medium text-brand underline">its certificates</Link>.
        </p>
      </Card>

      <h2 className="mt-10 mb-3 text-lg font-semibold">Recent activity</h2>
      {activity.length === 0 ? (
        <EmptyState title="No activity recorded for this event" />
      ) : (
        <ul className="divide-y divide-line rounded-lg border border-line bg-white text-sm">
          {activity.map((l) => (
            <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
              <span>
                <Badge tone="brand">{l.action.replaceAll("_", " ").toLowerCase()}</Badge>{" "}
                <span className="text-muted">{l.user ? `by ${l.user.name}` : "self-service"}</span>
              </span>
              <span className="text-xs text-muted">{formatDateTime(l.createdAt)}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
