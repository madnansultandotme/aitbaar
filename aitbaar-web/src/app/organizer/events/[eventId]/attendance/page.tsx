import Link from "next/link";
import { requirePageEventAccess } from "@/lib/auth/authorization";
import { getAttendance, type AttendanceFilter } from "@/server/services/attendance.service";
import { getEvent } from "@/server/services/event.service";
import { formatShortDate } from "@/lib/events/schedule";
import {
  Button, ButtonLink, Input, Notice, Pagination, Select,
} from "@/components/ui";
import { EmptyStateIllustration } from "@/components/visual";
import { AutoRefresh, LiveCodeSwitch } from "@/features/attendance/controls";
import { CheckInLinks } from "@/features/attendance/check-in-links";
import { AttendanceTable } from "@/features/attendance/attendance-table";

export const metadata = { title: "Attendance" };

const FILTERS: AttendanceFilter[] = ["all", "present", "absent", "complete", "partial"];

type ViewMode = "all" | "day" | "repeating" | "complete-only";

function getViewMode(multi: boolean, chosenDay: boolean, filter: AttendanceFilter): ViewMode {
  if (!multi) return "all";
  if (chosenDay) return "day";
  if (filter === "complete") return "complete-only";
  if (filter === "partial") return "repeating";
  return "all";
}

export default async function AttendancePage({
  params,
  searchParams,
}: {
  params: Promise<{ eventId: string }>;
  searchParams: Promise<{ q?: string; filter?: string; day?: string; page?: string }>;
}) {
  const { eventId } = await params;
  const sp = await searchParams;
  const user = await requirePageEventAccess(eventId);
  const event = await getEvent(user, eventId);
  const multi = event.days.length > 1;

  // A one-day event always looks at its only day. A multi-day event looks at one chosen day, or at all days together.
  const chosen = multi ? event.days.find((d) => d.id === sp.day) : event.days[0];
  const filter: AttendanceFilter = (FILTERS as string[]).includes(sp.filter ?? "") ? (sp.filter as AttendanceFilter) : "all";
  const page = Math.max(1, Number(sp.page) || 1);
  const att = await getAttendance(user, eventId, { q: sp.q, filter, dayId: chosen?.id, page });

  const anyOpen = event.days.some((d) => d.attendanceStatus === "OPEN");
  const canOpen = event.status === "PUBLISHED" || event.status === "ATTENDANCE_CLOSED" || event.status === "ONGOING" || event.status === "ATTENDANCE_OPEN";
  const viewMode = getViewMode(multi, Boolean(chosen), filter);

  const qs = (patch: Record<string, string | undefined>) => {
    const next = { q: sp.q, filter: filter !== "all" ? filter : undefined, day: chosen && multi ? chosen.id : undefined, ...patch };
    const query = Object.entries(next).filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(v as string)}`).join("&");
    return query ? `?${query}` : "";
  };

  return (
    <div className="space-y-6">
      <AutoRefresh enabled={anyOpen} />
      {!canOpen && !anyOpen && event.status === "DRAFT" && (
        <Notice tone="warn">Publish the event from the Overview tab before opening check-in.</Notice>
      )}
      {event.status === "COMPLETED" && <Notice>This event is completed, so check-in cannot be reopened.</Notice>}

      <CheckInLinks
        eventId={eventId}
        eventSlug={event.slug}
        eventToken={event.attendanceToken}
        mode={event.checkInMode}
        canOpen={canOpen}
        days={event.days.map((d) => ({
          id: d.id,
          dayNumber: d.dayNumber,
          label: d.label,
          attendanceStatus: d.attendanceStatus,
          attendanceToken: d.attendanceToken,
        }))}
      />

      <LiveCodeSwitch eventId={eventId} on={event.checkInLiveCode} />
      <div className="overflow-hidden rounded-xl border border-line bg-white">
        <div className={`grid grid-cols-2 divide-y divide-line sm:divide-x sm:divide-y-0 ${multi ? "lg:grid-cols-5" : "sm:grid-cols-4"}`}>
          <div className="px-4 py-3.5">
            <p className="text-xs font-medium text-muted">Going</p>
            <p className="mt-0.5 text-2xl font-bold tabular-nums text-ink">{att.stats.registered}</p>
          </div>
          <div className="px-4 py-3.5">
            <p className="text-xs font-medium text-muted">{chosen && multi ? `Present day ${chosen.dayNumber}` : "Present"}</p>
            <p className="mt-0.5 text-2xl font-bold tabular-nums text-ink">
              {chosen && multi ? att.stats.perDay.find((d) => d.dayId === chosen.id)?.present ?? 0 : att.stats.present}
            </p>
            {multi && !chosen && <p className="text-[11px] text-muted">At least one day</p>}
          </div>
          <div className="px-4 py-3.5">
            <p className="text-xs font-medium text-muted">Absent</p>
            <p className="mt-0.5 text-2xl font-bold tabular-nums text-ink">
              {chosen && multi ? Math.max(0, att.stats.registered - (att.stats.perDay.find((d) => d.dayId === chosen.id)?.present ?? 0)) : att.stats.absent}
            </p>
          </div>
          <div className="px-4 py-3.5">
            <p className="text-xs font-medium text-muted">Attendance rate</p>
            <p className="mt-0.5 text-2xl font-bold tabular-nums text-brand">
              {chosen && multi && att.stats.registered
                ? Math.round(((att.stats.perDay.find((d) => d.dayId === chosen.id)?.present ?? 0) / att.stats.registered) * 1000) / 10
                : att.stats.attendanceRate}%
            </p>
          </div>
          {multi && (
            <div className="px-4 py-3.5">
              <p className="text-xs font-medium text-muted">All days</p>
              <p className="mt-0.5 text-2xl font-bold tabular-nums text-ink">{att.stats.attendedAllDays}</p>
              <p className="text-[11px] text-muted">of {att.stats.totalDays} days</p>
            </div>
          )}
        </div>
      </div>

      <div>
        {multi && (
          <>
            <div className="mb-4 flex flex-wrap gap-2 border-b border-line pb-2">
              <Link
                href={qs({ day: undefined, filter: "all", page: undefined })}
                className={`inline-flex min-h-9 items-center rounded-t-lg border-b-2 px-4 text-sm font-medium ${
                  viewMode === "all" ? "border-brand text-brand" : "border-transparent text-muted hover:text-ink"
                }`}
              >
                All Days Overview
              </Link>
              <Link
                href={qs({ day: undefined, filter: "complete", page: undefined })}
                className={`inline-flex min-h-9 items-center rounded-t-lg border-b-2 px-4 text-sm font-medium ${
                  viewMode === "complete-only" ? "border-brand text-brand" : "border-transparent text-muted hover:text-ink"
                }`}
              >
                Attended All Days ({att.stats.attendedAllDays})
              </Link>
              <Link
                href={qs({ day: undefined, filter: "partial", page: undefined })}
                className={`inline-flex min-h-9 items-center rounded-t-lg border-b-2 px-4 text-sm font-medium ${
                  viewMode === "repeating" ? "border-brand text-brand" : "border-transparent text-muted hover:text-ink"
                }`}
              >
                Repeating Attendance ({att.stats.present - att.stats.attendedAllDays})
              </Link>
            </div>
            <nav aria-label="Choose a day" className="mb-4 flex flex-wrap gap-2">
              {event.days.map((d) => {
                const active = chosen?.id === d.id;
                const count = att.stats.perDay.find((x) => x.dayId === d.id)?.present ?? 0;
                return (
                  <Link
                    key={d.id}
                    href={qs({ day: d.id, filter: undefined, page: undefined })}
                    aria-current={active ? "page" : undefined}
                    className={`inline-flex min-h-9 items-center gap-2 rounded-full border px-4 text-sm font-medium ${active ? "border-brand bg-brand text-white" : "border-line hover:bg-surface"}`}
                  >
                    Day {d.dayNumber}
                    {d.label && <span className="text-xs">· {d.label}</span>}
                    <span className={`text-xs ${active ? "text-white" : "text-muted"}`}>{formatShortDate(d.date)} · {count} present</span>
                    {d.attendanceStatus === "OPEN" && (
                      <>
                        <span aria-hidden className={`size-2 rounded-full aitbaar-live-dot ${active ? "bg-white" : "bg-ok"}`} />
                        <span className="sr-only">(check-in open)</span>
                      </>
                    )}
                  </Link>
                );
              })}
            </nav>
          </>
        )}

        <form className="mb-4 flex flex-wrap gap-2" role="search">
          {chosen && multi && <input type="hidden" name="day" value={chosen.id} />}
          <Input name="q" defaultValue={sp.q} placeholder="Search participants" aria-label="Search participants" className="max-w-xs" />
          <Select name="filter" defaultValue={filter} aria-label="Filter by status" className="w-full sm:w-56">
            <option value="all">All</option>
            <option value="present">{multi && !chosen ? "Attended at least one day" : "Present"}</option>
            <option value="absent">{multi && !chosen ? "Attended no day" : "Absent"}</option>
            {multi && !chosen && <option value="complete">Attended every day</option>}
            {multi && !chosen && <option value="partial">Attended some days</option>}
          </Select>
          <Button type="submit" variant="secondary">Apply</Button>
          <ButtonLink variant="secondary" href={`/api/events/${eventId}/participants/export`} prefetch={false}>
            Export CSV
          </ButtonLink>
        </form>

        {att.items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line bg-white/80 px-6 py-12 text-center">
            <EmptyStateIllustration variant="attendees" className="mb-3" />
            {sp.q || filter !== "all" ? (
              <>
                <p className="text-base font-semibold text-ink">No participants match your search or filter</p>
                <p className="mx-auto mt-1.5 max-w-md text-sm text-muted">Try another name or reset the active search and status filter.</p>
                <div className="mt-5 flex justify-center">
                  <ButtonLink variant="secondary" href={`/organizer/events/${eventId}/attendance${qs({ q: undefined, filter: undefined, page: undefined })}`}>
                    Clear search and filter
                  </ButtonLink>
                </div>
              </>
            ) : (
              <>
                <p className="text-base font-semibold text-ink">No participants to show</p>
                <p className="mx-auto mt-1.5 max-w-md text-sm text-muted">Only guests who are going appear here. Add them on the Participants tab by import or registration.</p>
              </>
            )}
          </div>
        ) : (
          <AttendanceTable
            eventId={eventId}
            items={att.items}
            days={att.days}
            chosenDayId={chosen?.id ?? null}
            multi={multi}
          />
        )}
        <Pagination page={att.page} pageSize={att.pageSize} total={att.total} hrefFor={(p) => qs({ page: String(p) })} />
      </div>
    </div>
  );
}
