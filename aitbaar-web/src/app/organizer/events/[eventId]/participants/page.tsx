import Link from "next/link";
import { Download } from "lucide-react";
import { requirePageEventAccess } from "@/lib/auth/authorization";
import { db } from "@/lib/db/client";
import { GUEST_SORTS, GUEST_TABS, listParticipants, type GuestSort, type GuestTab } from "@/server/services/participant.service";
import { Badge, Button, ButtonLink, Input, Notice, Pagination, Select, StatCard } from "@/components/ui";
import { EmptyStateIllustration } from "@/components/visual";
import { ImportPanel } from "@/features/participants/import-panel";
import { ParticipantsTable } from "@/features/participants/participants-table";
import { ApproveAllButton, DecisionButtons, GuestDetailButton } from "@/features/registration/guest-actions";
import { STATUS_TONE, statusText } from "@/lib/registration/state";

export const metadata = { title: "Participants" };

const TAB_LABEL: Record<GuestTab, string> = {
  going: "Going",
  pending: "Pending",
  waitlist: "Waitlist",
  not_going: "Not going",
  checked_in: "Checked in",
  not_checked_in: "Not checked in",
  all: "All",
};

const SORT_LABEL: Record<GuestSort, string> = {
  registered: "Newest registrations",
  name: "Name",
  email: "Email",
  checkin: "Latest check-in",
};

type Search = { q?: string; filter?: string; page?: string; tab?: string; ticket?: string; sort?: string };

export default async function ParticipantsPage({ params, searchParams }: { params: Promise<{ eventId: string }>; searchParams: Promise<Search> }) {
  const { eventId } = await params;
  const sp = await searchParams;
  const user = await requirePageEventAccess(eventId);
  const page = Math.max(1, Number(sp.page) || 1);
  const tab = GUEST_TABS.find((t) => t === sp.tab) ?? "going";
  const sort = GUEST_SORTS.find((s) => s === sp.sort) ?? "registered";
  const filter = (["present", "absent", "complete", "partial"] as const).find((f) => f === sp.filter) ?? "all";
  const [tickets, questions, event, eventDays] = await Promise.all([
    db.ticketType.findMany({ where: { eventId }, orderBy: [{ position: "asc" }, { createdAt: "asc" }], select: { id: true, name: true } }),
    db.registrationQuestion.findMany({ where: { eventId }, select: { id: true } }),
    db.event.findUniqueOrThrow({ where: { id: eventId }, select: { registrationCapacity: true } }),
    db.eventDay.findMany({ where: { eventId }, orderBy: { dayNumber: "asc" }, select: { id: true, dayNumber: true, label: true, date: true } }),
  ]);
  const ticket = tickets.find((t) => t.id === sp.ticket)?.id;
  const { items, total, pageSize, totalDays, counts, multipleTickets } = await listParticipants(user, eventId, {
    q: sp.q,
    tab,
    filter,
    ticketTypeId: ticket,
    sort,
    page,
  });
  const multi = totalDays > 1;
  const questionIds = questions.map((q) => q.id);
  const overCapacity = event.registrationCapacity !== null && counts.going > event.registrationCapacity;

  // Every link keeps the current view, except what it changes.
  const query = (change: Partial<Search>) => {
    const next = { q: sp.q, tab, ticket, sort, filter: filter === "all" ? undefined : filter, ...change };
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(next)) if (v && !(k === "tab" && v === "going") && !(k === "sort" && v === "registered")) p.set(k, v);
    const s = p.toString();
    return s ? `?${s}` : "?";
  };
  const exportParams = new URLSearchParams(query({ page: undefined }).slice(1));
  exportParams.set("tab", tab);

  return (
    <>
      <nav aria-label="Guest status" className="mb-6 flex flex-wrap gap-2">
        {GUEST_TABS.filter((t) => t !== "all").map((t) => {
          const active = t === tab;
          const count = counts[t as Exclude<GuestTab, "all">];
          // As in Luma, Pending and Waitlist only appear when someone is in them.
          if ((t === "pending" || t === "waitlist") && count === 0 && !active) return null;
          return (
            <Link
              key={t}
              href={query({ tab: t, page: undefined })}
              aria-current={active ? "page" : undefined}
              className={`group inline-flex min-h-11 items-center gap-2 rounded-full border px-5 text-sm font-medium transition-colors duration-150 ${
                active
                  ? "border-brand bg-brand text-white"
                  : "border-line bg-white text-ink hover:border-brand/50 hover:bg-brand-soft"
              }`}
            >
              {TAB_LABEL[t]} 
              <span className={`flex items-center justify-center min-w-[24px] h-6 rounded-full px-2 tabular-nums text-xs font-semibold transition-colors ${
                active ? "bg-white/20 text-white" : "bg-surface text-muted group-hover:bg-brand/10 group-hover:text-brand"
              }`}>
                {count}
              </span>
            </Link>
          );
        })}
      </nav>

      {overCapacity && (
        <div className="mb-4">
          <Notice tone="warn">
            {counts.going} guests are going, more than the event capacity of {event.registrationCapacity}. Nobody is removed, but no one new can be approved.
          </Notice>
        </div>
      )}

      <div className="aitbaar-card-shadow mb-6 overflow-hidden rounded-xl border border-line bg-white">
        <form className="flex flex-wrap items-end gap-3 p-4" role="search">
          <input type="hidden" name="tab" value={tab} />
          <div className="flex-1 min-w-[280px]">
            <label htmlFor="search-input" className="mb-1.5 block text-xs font-medium text-muted">Search</label>
            <Input 
              id="search-input"
              name="q" 
              defaultValue={sp.q} 
              placeholder="Name, email, domain, organization..." 
              aria-label="Search guests" 
              className="w-full"
            />
          </div>
          {multipleTickets && (
            <div className="w-48">
              <label htmlFor="ticket-filter" className="mb-1.5 block text-xs font-medium text-muted">Ticket</label>
              <Select id="ticket-filter" name="ticket" defaultValue={ticket ?? ""} aria-label="Filter by ticket">
                <option value="">All tickets</option>
                {tickets.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </Select>
            </div>
          )}
          {(tab === "going" || tab === "all") && (
            <div className={multi ? "w-60" : "w-44"}>
              <label htmlFor="attendance-filter" className="mb-1.5 block text-xs font-medium text-muted">Attendance</label>
              <Select id="attendance-filter" name="filter" defaultValue={filter} aria-label="Filter by attendance">
                <option value="all">Any attendance</option>
                <option value="present">{multi ? "Attended at least one day" : "Present"}</option>
                <option value="absent">{multi ? "Attended no day" : "Absent"}</option>
                {multi && <option value="complete">Attended every day</option>}
                {multi && <option value="partial">Attended some days</option>}
              </Select>
            </div>
          )}
          <div className="w-52">
            <label htmlFor="sort-select" className="mb-1.5 block text-xs font-medium text-muted">Sort by</label>
            <Select id="sort-select" name="sort" defaultValue={sort} aria-label="Sort by">
              {GUEST_SORTS.map((s) => (
                <option key={s} value={s}>{SORT_LABEL[s]}</option>
              ))}
            </Select>
          </div>
          <div className="flex gap-2">
            <Button type="submit" variant="secondary">Apply filters</Button>
          </div>
        </form>
        <div className="flex flex-wrap gap-2 border-t border-line/50 bg-surface/40 px-4 py-3">
          <ButtonLink variant="secondary" href={`/api/events/${eventId}/participants/export`} prefetch={false}>
            <Download className="size-4" aria-hidden /> Export all
          </ButtonLink>
          <ButtonLink variant="secondary" href={`/api/events/${eventId}/participants/export?${exportParams.toString()}`} prefetch={false}>
            <Download className="size-4" aria-hidden /> Export filtered
          </ButtonLink>
        </div>
      </div>

      {tab === "pending" && (
        <div className="mb-4">
          <ApproveAllButton eventId={eventId} pending={counts.pending} />
        </div>
      )}

      <ImportPanel eventId={eventId} eventDays={eventDays} />

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line bg-white/80 px-6 py-12 text-center">
          <EmptyStateIllustration variant="attendees" className="mb-3" />
          <p className="text-base font-semibold text-ink">
            {sp.q || filter !== "all" || ticket ? "No guests match your search or filter" : `No guests in ${TAB_LABEL[tab]}`}
          </p>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-muted">
            {sp.q || filter !== "all" || ticket
              ? "Try a different search word or reset your active filters to see all guests."
              : tab !== "going"
                ? `Nobody is currently in ${TAB_LABEL[tab].toLowerCase()}.`
                : "Guests appear here when they register on the event page, or when you import a CSV with name and email columns."}
          </p>
          {(sp.q || filter !== "all" || ticket) && (
            <div className="mt-5 flex justify-center">
              <ButtonLink variant="secondary" href={query({ q: undefined, filter: undefined, ticket: undefined, page: undefined })}>
                Clear filters
              </ButtonLink>
            </div>
          )}
        </div>
      ) : (
        <ParticipantsTable
          eventId={eventId}
          items={items}
          multi={multi}
          totalDays={totalDays}
          multipleTickets={multipleTickets}
          questionIds={questionIds}
        />
      )}
      <Pagination page={page} pageSize={pageSize} total={total} hrefFor={(p) => query({ page: String(p) })} />
    </>
  );
}
