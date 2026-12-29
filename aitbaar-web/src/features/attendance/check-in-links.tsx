import { Download, ExternalLink, Monitor } from "lucide-react";
import { Badge, ButtonLink, Card, Input } from "@/components/ui";
import { CopyButton } from "@/components/client";
import { attendanceUrl } from "@/lib/qr";
import { AttendanceToggle, CheckInModeSwitch } from "./controls";

interface DayRow {
  id: string;
  dayNumber: number;
  label: string | null;
  attendanceStatus: "OPEN" | "CLOSED";
  attendanceToken: string | null;
}

const dayName = (d: { dayNumber: number; label: string | null }) => (d.label ? `Day ${d.dayNumber} · ${d.label}` : `Day ${d.dayNumber}`);

/**
 * Check-in controls and links. What it shows depends on the event:
 *  - one-day event: one link, one open/close button;
 *  - several days, one link: the same link, plus a day list where exactly one day can be open;
 *  - several days, a link per day: each day has its own link, QR code and open/close button.
 */
export function CheckInLinks({
  eventId,
  eventSlug,
  eventToken,
  mode,
  days,
  canOpen,
}: {
  eventId: string;
  eventSlug: string;
  eventToken: string;
  mode: "EVENT_LINK" | "DAY_LINKS";
  days: DayRow[];
  /** The event is in a state where attendance can be opened (published, ongoing, or between days). */
  canOpen: boolean;
}) {
  const multi = days.length > 1;
  const open = days.filter((d) => d.attendanceStatus === "OPEN");
  const eventUrl = attendanceUrl(eventToken);

  const draftNotice = !canOpen && open.length === 0 ? "Publish the event before opening check-in." : undefined;

  if (!multi) {
    const day = days[0];
    const isOpen = day.attendanceStatus === "OPEN";
    return (
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold">Check-in link</h2>
            <p className="mt-1 text-sm text-muted">Share this link or QR code with participants. Only registered emails can check in.</p>
          </div>
          <div className="flex items-center gap-3">
            <Badge tone={isOpen ? "ok" : "neutral"} pulse={isOpen} dot={!isOpen}>{isOpen ? "Open" : "Closed"}</Badge>
            <AttendanceToggle eventId={eventId} open={isOpen} canOpen={canOpen} blockedReason={draftNotice} />
          </div>
        </div>
        <LinkBlock eventId={eventId} eventSlug={eventSlug} url={eventUrl} />
      </Card>
    );
  }

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold">Check-in by day</h2>
          <p className="mt-1 max-w-xl text-sm text-muted">
            {mode === "EVENT_LINK"
              ? "One link and QR code for the whole event. Open one day at a time: anyone who scans checks into the day that is open."
              : "Each day has its own private link and QR code. Days can be open at the same time."}
          </p>
        </div>
        <CheckInModeSwitch eventId={eventId} mode={mode} anyOpen={open.length > 0} />
      </div>

      {mode === "EVENT_LINK" && <LinkBlock eventId={eventId} eventSlug={eventSlug} url={eventUrl} />}

      <ul className="mt-5 divide-y divide-line rounded-lg border border-line">
        {days.map((d) => {
          const isOpen = d.attendanceStatus === "OPEN";
          const otherOpen = mode === "EVENT_LINK" && open.some((o) => o.id !== d.id);
          const blocked = otherOpen ? "Close the open day first" : draftNotice;
          const url = d.attendanceToken ? attendanceUrl(d.attendanceToken) : null;
          return (
            <li key={d.id} className="space-y-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <p className="font-medium text-ink">{dayName(d)}</p>
                  <Badge tone={isOpen ? "ok" : "neutral"} pulse={isOpen} dot={!isOpen}>{isOpen ? "Open" : "Closed"}</Badge>
                </div>
                <AttendanceToggle
                  eventId={eventId}
                  dayId={d.id}
                  dayName={`day ${d.dayNumber}`}
                  open={isOpen}
                  canOpen={canOpen && !otherOpen}
                  blockedReason={blocked}
                />
              </div>
              {mode === "DAY_LINKS" && url && (
                <div className="flex flex-wrap items-center gap-2">
                  <div className="min-w-64 flex-1">
                    <Input readOnly value={url} aria-label={`Check-in link for day ${d.dayNumber}`} className="font-mono text-xs" />
                  </div>
                  <CopyButton value={url} label="Copy link" />
                  <ButtonLink variant="secondary" href={url} target="_blank" rel="noreferrer">
                    <ExternalLink className="size-4" aria-hidden /> Open
                  </ButtonLink>
                  <ButtonLink variant="secondary" href={`/organizer/events/${eventId}/checkin?day=${d.id}`}>
                    <Monitor className="size-4" aria-hidden /> Show on screen
                  </ButtonLink>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function LinkBlock({ eventId, eventSlug, url }: { eventId: string; eventSlug: string; url: string }) {
  return (
    <div className="mt-5 flex flex-wrap items-start gap-6">
      <div className="shrink-0 rounded-xl border border-line bg-white p-2 shadow-xs">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/api/events/${eventId}/qr`}
          alt="QR code for the check-in link"
          width={148}
          height={148}
          className="rounded-lg"
        />
      </div>
      <div className="min-w-64 flex-1 space-y-3">
        <Input readOnly value={url} aria-label="Check-in URL" className="font-mono text-xs" />
        <div className="flex flex-wrap gap-2">
          <CopyButton value={url} label="Copy link" />
          <ButtonLink variant="secondary" href={`/api/events/${eventId}/qr`} download={`attendance-${eventSlug}.png`} prefetch={false}>
            <Download className="size-4" aria-hidden /> Download QR
          </ButtonLink>
          <ButtonLink variant="secondary" href={url} target="_blank" rel="noreferrer">
            <ExternalLink className="size-4" aria-hidden /> Open page
          </ButtonLink>
          <ButtonLink href={`/organizer/events/${eventId}/checkin`}>
            <Monitor className="size-4" aria-hidden /> Show on screen
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}
