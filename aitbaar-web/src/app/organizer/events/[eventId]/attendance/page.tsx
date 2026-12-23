import Link from "next/link";
import { requirePageEventAccess } from "@/lib/auth/authorization";
import { getAttendance, type AttendanceFilter } from "@/server/services/attendance.service";
import { getEvent } from "@/server/services/event.service";
import { formatShortDate } from "@/lib/events/schedule";
import {
  Badge, Button, ButtonLink, EmptyState, formatDateTime, Input, Notice, Pagination, Select, StatCard, TableWrap, td, th,
} from "@/components/ui";
import { AutoRefresh, DayCellToggle, LiveCodeSwitch, ManualToggle } from "@/features/attendance/controls";
import { CheckInLinks } from "@/features/attendance/check-in-links";

export const metadata = { title: "Attendance" };

const FILTERS: AttendanceFilter[] = ["all", "present", "absent", "complete", "partial"];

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

  const qs = (patch: Record<string, string | undefined>) => {
    const next = { q: sp.q, filter: filter !== "all" ? filter : undefined, day: chosen && multi ? chosen.id : undefined, ...patch };
    const query = Object.entries(next).filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(v as string)}`).join("&");
    return query ? `?${query}` : "";
  };

  return (
    <div className="space-y-8">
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
      <div className={`grid grid-cols-2 gap-3 ${multi ? "lg:grid-cols-5" : "lg:grid-cols-4"}`}>
        <StatCard label="Going" value={att.stats.registered} />
        <StatCard
          label={chosen && multi ? `Present on day ${chosen.dayNumber}` : "Present"}
          value={chosen && multi ? att.stats.perDay.find((d) => d.dayId === chosen.id)?.present ?? 0 : att.stats.present}
          hint={multi && !chosen ? "At least one day" : undefined}
        />
        <StatCard label="Absent" value={chosen && multi ? Math.max(0, att.stats.registered - (att.stats.perDay.find((d) => d.dayId === chosen.id)?.present ?? 0)) : att.stats.absent} />
        <StatCard
          label="Attendance rate"
          value={`${
            chosen && multi && att.stats.registered
              ? Math.round(((att.stats.perDay.find((d) => d.dayId === chosen.id)?.present ?? 0) / att.stats.registered) * 1000) / 10
              : att.stats.attendanceRate
          }%`}
        />
        {multi && <StatCard label="Attended every day" value={att.stats.attendedAllDays} hint={`of ${att.stats.totalDays} days`} />}
      </div>

      <div>
        {multi && (
          <nav aria-label="Choose a day" className="mb-4 flex flex-wrap gap-2">
            <Link
              href={qs({ day: undefined, filter: undefined, page: undefined })}
              aria-current={!chosen ? "page" : undefined}
              className={`inline-flex min-h-9 items-center rounded-full border px-4 text-sm font-medium ${!chosen ? "border-brand bg-brand text-white" : "border-line hover:bg-surface"}`}
            >
              All days
            </Link>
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
                  <span className={`text-xs ${active ? "text-white" : "text-muted"}`}>{formatShortDate(d.date)} · {count}</span>
                  {d.attendanceStatus === "OPEN" && (
                    <>
                      <span aria-hidden className={`size-2 rounded-full ${active ? "bg-white" : "bg-ok"}`} />
                      <span className="sr-only">(check-in open)</span>
                    </>
                  )}
                </Link>
              );
            })}
          </nav>
        )}

        <form className="mb-4 flex flex-wrap gap-2" role="search">
          {chosen && multi && <input type="hidden" name="day" value={chosen.id} />}
          <Input name="q" defaultValue={sp.q} placeholder="Search participants" aria-label="Search participants" className="max-w-xs" />
          <Select name="filter" defaultValue={filter} aria-label="Filter by status" className="w-56">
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
          sp.q || filter !== "all" ? (
            <EmptyState
              title="No participants match your search or filter"
              action={
                <ButtonLink variant="secondary" href={`/organizer/events/${eventId}/attendance${qs({ q: undefined, filter: undefined, page: undefined })}`}>
                  Clear search and filter
                </ButtonLink>
              }
            />
          ) : (
            <EmptyState
              title="No participants to show"
              description="Only guests who are going appear here. Add them on the Participants tab by import or registration."
            />
          )
        ) : multi && !chosen ? (
          // All days: one column per day. Each cell can be corrected by hand.
          <TableWrap>
            <thead>
              <tr>
                <th className={th}>Name</th>
                <th className={th}>Email</th>
                {event.days.map((d) => (
                  <th key={d.id} className={`${th} text-center`}>Day {d.dayNumber}</th>
                ))}
                <th className={`${th} text-center`}>Days attended</th>
              </tr>
            </thead>
            <tbody>
              {att.items.map((p) => (
                <tr key={p.participantId}>
                  <td className={`${td} font-medium`}>{p.name}</td>
                  <td className={td}>{p.email}</td>
                  {event.days.map((d) => {
                    const cell = p.perDay.find((x) => x.dayId === d.id);
                    return (
                      <td key={d.id} className={`${td} text-center`} title={cell?.checkedInAt ? formatDateTime(cell.checkedInAt) : undefined}>
                        <DayCellToggle
                          eventId={eventId}
                          participantId={p.participantId}
                          dayId={d.id}
                          dayNumber={d.dayNumber}
                          present={Boolean(cell?.present)}
                          name={p.name}
                        />
                      </td>
                    );
                  })}
                  <td className={`${td} text-center tabular-nums`}>
                    <Badge tone={p.daysAttended === att.days.length ? "ok" : p.daysAttended > 0 ? "brand" : "neutral"}>
                      {p.daysAttended} / {att.days.length}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        ) : (
          <TableWrap>
            <thead>
              <tr>
                <th className={th}>Name</th>
                <th className={th}>Email</th>
                <th className={th}>Organization</th>
                <th className={th}>Status</th>
                <th className={th}>Checked in</th>
                <th className={th}><span className="sr-only">Correction</span></th>
              </tr>
            </thead>
            <tbody>
              {att.items.map((p) => (
                <tr key={p.participantId}>
                  <td className={`${td} font-medium`}>{p.name}</td>
                  <td className={td}>{p.email}</td>
                  <td className={td}>{p.organization ?? "—"}</td>
                  <td className={td}>
                    <Badge tone={p.status === "PRESENT" ? "ok" : "neutral"}>{p.status === "PRESENT" ? "Present" : "Absent"}</Badge>
                  </td>
                  <td className={td}>{p.checkedInAt ? formatDateTime(p.checkedInAt) : "—"}</td>
                  <td className={`${td} text-right`}>
                    <ManualToggle eventId={eventId} participantId={p.participantId} present={p.status === "PRESENT"} dayId={chosen?.id} />
                  </td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        )}
        <Pagination page={att.page} pageSize={att.pageSize} total={att.total} hrefFor={(p) => qs({ page: String(p) })} />
      </div>
    </div>
  );
}
