import { CalendarDays, MapPin } from "lucide-react";
import { PublicShell } from "@/components/public-shell";
import { Badge, Card, formatDate, Notice } from "@/components/ui";
import { StatusIndicator } from "@/components/visual";
import { CheckInForm } from "@/features/attendance/check-in-form";
import { dayOfTotal } from "@/lib/events/schedule";
import { getEventForAttendance } from "@/server/services/attendance.service";

export const metadata = { title: "Mark attendance", robots: { index: false } };

export default async function AttendancePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ c?: string }>;
}) {
  const { token } = await params;
  const liveCode = (await searchParams).c ?? null;
  const event = await getEventForAttendance(token, liveCode);
  const multi = (event?.totalDays ?? 1) > 1;
  const dayText = event?.day ? [dayOfTotal(event.day.dayNumber, event.totalDays), event.day.label].filter(Boolean).join(" · ") : "";

  return (
    <PublicShell header="minimal" footer="minimal">
      <Card className="aitbaar-card-shadow overflow-hidden p-0">
        {!event ? (
          <div className="p-6">
            <Notice tone="bad">
              This attendance link is invalid or has been replaced. Ask the event organizer for the current QR code or check-in link.
            </Notice>
          </div>
        ) : (
          <>
            <div className="border-b border-line/80 bg-gradient-to-br from-brand-soft/60 via-white to-white p-5 sm:p-6">
              <div className="flex flex-wrap items-center gap-2">
                {event.attendanceStatus === "OPEN" ? (
                  <StatusIndicator tone="live" label="Check-in open" />
                ) : (
                  <StatusIndicator tone="closed" label="Check-in closed" />
                )}
                {multi && dayText && <Badge tone="brand">{dayText}</Badge>}
              </div>
              <h1 className="mt-3 text-2xl font-bold tracking-tight text-ink">{event.name}</h1>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays className="size-4 shrink-0 text-brand" aria-hidden />
                  {formatDate(event.date)}
                </span>
                {event.location && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="size-4 shrink-0 text-brand" aria-hidden />
                    {event.location}
                  </span>
                )}
              </div>
            </div>
            <div className="p-5 sm:p-6">
              {event.attendanceStatus === "OPEN" && !event.liveCodeOk ? (
                <Notice tone="warn">
                  This event checks people in with the live QR code shown on the screen at the venue. Scan it there to check in. Codes change every minute, so a photo or a forwarded link does not work.
                </Notice>
              ) : event.attendanceStatus === "OPEN" ? (
                <CheckInForm token={token} liveCode={event.liveCodeRequired ? liveCode : null} />
              ) : (
                <Notice tone="warn">
                  Attendance is currently closed. Your attendance has not been recorded for this visit.
                  {multi && !event.day ? " Check-in opens for one day at a time. Ask the organizer which day is open." : " Ask the organizer if check-in should be open."}
                </Notice>
              )}
            </div>
          </>
        )}
      </Card>
    </PublicShell>
  );
}
