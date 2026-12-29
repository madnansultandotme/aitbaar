import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requirePageEventAccess } from "@/lib/auth/authorization";
import { getEventWithStats } from "@/server/services/event.service";
import { attendanceUrl } from "@/lib/qr";
import { currentLiveCode } from "@/lib/security/checkin-code";
import { formatLongDate } from "@/lib/events/schedule";
import { Badge, Card, Notice } from "@/components/ui";
import { StatusIndicator } from "@/components/visual";
import { CopyButton } from "@/components/client";
import { AttendanceToggle, AutoRefresh } from "@/features/attendance/controls";

export const metadata = { title: "Check-in screen" };

/** Large QR code and link for a projector or a printed sign at the venue. */
export default async function CheckInScreenPage({
  params,
  searchParams,
}: {
  params: Promise<{ eventId: string }>;
  searchParams: Promise<{ day?: string }>;
}) {
  const { eventId } = await params;
  const sp = await searchParams;
  const user = await requirePageEventAccess(eventId);
  const { event, stats } = await getEventWithStats(user, eventId);

  const multi = event.days.length > 1;
  const perDay = event.checkInMode === "DAY_LINKS" && multi;
  const canOpen = event.status === "PUBLISHED" || event.status === "ATTENDANCE_CLOSED" || event.status === "ONGOING" || event.status === "ATTENDANCE_OPEN";
  const back = (
    <Link href={`/organizer/events/${eventId}/attendance`} className="inline-flex min-h-8 items-center gap-1 text-sm text-muted hover:text-ink">
      <ArrowLeft className="size-4" aria-hidden /> Attendance
    </Link>
  );

  // With a link per day the screen is for one day, so ask which if none was chosen.
  const day = perDay ? event.days.find((d) => d.id === sp.day) : undefined;
  if (perDay && !day) {
    return (
      <div className="mx-auto max-w-xl">
        <div className="mb-4">{back}</div>
        <h2 className="text-2xl font-semibold tracking-tight">Which day?</h2>
        <p className="mt-1 mb-5 text-sm text-muted">This event has a separate check-in link for each day. Choose the day to show.</p>
        <ul className="space-y-2">
          {event.days.map((d) => (
            <li key={d.id}>
              <Link
                href={`?day=${d.id}`}
                className="flex min-h-12 items-center justify-between gap-3 rounded-lg border border-line bg-white px-4 py-3 hover:border-brand"
              >
                <span className="font-medium">
                  Day {d.dayNumber}
                  {d.label ? ` · ${d.label}` : ""}
                  <span className="ml-2 font-normal text-muted">{formatLongDate(d.date)}</span>
                </span>
                <Badge tone={d.attendanceStatus === "OPEN" ? "ok" : "neutral"}>{d.attendanceStatus === "OPEN" ? "Open" : "Closed"}</Badge>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  // Whole-event link: the screen follows whichever day is open.
  const openDay = perDay ? undefined : event.days.find((d) => d.attendanceStatus === "OPEN");
  const shown = day ?? openDay;
  const open = day ? day.attendanceStatus === "OPEN" : Boolean(openDay);
  const token = day ? (day.attendanceToken as string) : event.attendanceToken;
  // With live codes the QR and link carry this minute's code; the screen refreshes, so they keep changing.
  const live = event.checkInLiveCode ? currentLiveCode(token) : null;
  const url = live ? `${attendanceUrl(token)}?c=${live.code}` : attendanceUrl(token);
  const qrBase = day ? `/api/events/${eventId}/qr?day=${day.id}` : `/api/events/${eventId}/qr?`;
  const qrSrc = live ? `${qrBase}${day ? "&" : ""}live=1&t=${live.slot}` : qrBase.replace(/\?$/, "");
  const checkedIn = shown ? (stats.perDay.find((d) => d.dayId === shown.id)?.present ?? 0) : stats.present;

  return (
    <div className="mx-auto max-w-2xl text-center">
      <AutoRefresh enabled={event.attendanceStatus === "OPEN"} intervalMs={5000} />
      <div className="mb-4 flex items-center justify-between gap-3 text-left">
        {back}
        <div className="flex items-center gap-3">
          {open ? (
            <StatusIndicator tone="live" label="Check-in open" />
          ) : (
            <StatusIndicator tone="closed" label="Check-in closed" />
          )}
          {day ? (
            <AttendanceToggle
              eventId={eventId}
              dayId={day.id}
              dayName={`day ${day.dayNumber}`}
              open={open}
              canOpen={canOpen}
              blockedReason="Publish the event first"
            />
          ) : multi ? null : (
            <AttendanceToggle eventId={eventId} open={open} canOpen={canOpen} blockedReason="Publish the event first" />
          )}
        </div>
      </div>

      <h2 className="text-3xl font-semibold tracking-tight">Scan to check in</h2>
      <p className="mt-1 text-lg text-muted">
        {event.name}
        {multi && shown ? ` · Day ${shown.dayNumber} of ${event.days.length}${shown.label ? ` · ${shown.label}` : ""}` : ""}
      </p>

      {!open && (
        <div className="mx-auto mt-6 max-w-md text-left">
          <Notice tone="warn">
            {multi && !day
              ? "No day is open. Open a day from the Attendance tab, and this screen will show it."
              : canOpen
                ? "Check-in is closed. Open it to let attendees mark themselves present."
                : "Check-in is not available for this event right now."}
          </Notice>
        </div>
      )}

      <Card className={`aitbaar-card-shadow-lg mx-auto mt-6 w-fit rounded-2xl border-2 p-5 transition-opacity ${open ? "border-brand-border bg-white" : "border-line opacity-45"}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={qrSrc} alt={`QR code to check in to ${event.name}`} width={360} height={360} className="size-[min(78vw,360px)]" />
      </Card>

      {live && (
        <p className="mt-4 text-sm text-muted">Live code: this QR changes every minute. Photos and forwarded links stop working after a few minutes.</p>
      )}
      <p className="mt-5 text-sm text-muted">Or open this link and enter the email you registered with:</p>
      <p className="mt-1 text-lg font-medium break-all">{url}</p>
      <div className="mt-3 flex justify-center">
        <CopyButton value={url} label="Copy link" />
      </div>

      <p className="mt-8 text-2xl font-semibold tabular-nums">
        {checkedIn} <span className="text-muted">of</span> {stats.registered}
      </p>
      <p className="text-sm text-muted">checked in{multi && shown ? ` on day ${shown.dayNumber}` : ""}</p>
    </div>
  );
}
