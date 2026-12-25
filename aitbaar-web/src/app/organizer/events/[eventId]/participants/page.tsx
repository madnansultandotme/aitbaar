import Link from "next/link";
import { Download, Users } from "lucide-react";
import { requirePageEventAccess } from "@/lib/auth/authorization";
import { db } from "@/lib/db/client";
import { GUEST_SORTS, GUEST_TABS, listParticipants, type GuestSort, type GuestTab } from "@/server/services/participant.service";
import { Badge, Button, ButtonLink, EmptyState, Input, Notice, Pagination, Select, TableWrap, td, th } from "@/components/ui";
import { ImportPanel } from "@/features/participants/import-panel";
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
  const [tickets, questions, event] = await Promise.all([
    db.ticketType.findMany({ where: { eventId }, orderBy: [{ position: "asc" }, { createdAt: "asc" }], select: { id: true, name: true } }),
    db.registrationQuestion.findMany({ where: { eventId }, select: { id: true } }),
    db.event.findUniqueOrThrow({ where: { id: eventId }, select: { registrationCapacity: true } }),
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
      <nav aria-label="Guest status" className="mb-4 flex flex-wrap gap-2">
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
              className={`inline-flex min-h-9 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors ${
                active ? "border-brand bg-brand text-white" : "border-line bg-white text-ink hover:border-brand hover:bg-brand-soft"
              }`}
            >
              {TAB_LABEL[t]} <span className={`tabular-nums ${active ? "text-white" : "text-muted"}`}>{count}</span>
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

      <div className="aitbaar-card-shadow mb-6 flex flex-wrap items-end justify-between gap-3 rounded-xl border border-line bg-white p-3.5">
        <form className="flex flex-1 flex-wrap gap-2" role="search">
          <input type="hidden" name="tab" value={tab} />
          <Input name="q" defaultValue={sp.q} placeholder="Name, email, email domain, organization" aria-label="Search guests" className="min-w-56 flex-1" />
          {multipleTickets && (
            <Select name="ticket" defaultValue={ticket ?? ""} aria-label="Filter by ticket" className="w-44">
              <option value="">All tickets</option>
              {tickets.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </Select>
          )}
          {(tab === "going" || tab === "all") && (
            <Select name="filter" defaultValue={filter} aria-label="Filter by attendance" className={multi ? "w-56" : "w-36"}>
              <option value="all">Any attendance</option>
              <option value="present">{multi ? "Attended at least one day" : "Present"}</option>
              <option value="absent">{multi ? "Attended no day" : "Absent"}</option>
              {multi && <option value="complete">Attended every day</option>}
              {multi && <option value="partial">Attended some days</option>}
            </Select>
          )}
          <Select name="sort" defaultValue={sort} aria-label="Sort by" className="w-52">
            {GUEST_SORTS.map((s) => (
              <option key={s} value={s}>{SORT_LABEL[s]}</option>
            ))}
          </Select>
          <Button type="submit" variant="secondary">Apply</Button>
        </form>
        <div className="flex flex-wrap gap-2">
          <ButtonLink variant="secondary" href={`/api/events/${eventId}/participants/export`} prefetch={false}>
            <Download className="size-4" aria-hidden /> Download all
          </ButtonLink>
          <ButtonLink variant="secondary" href={`/api/events/${eventId}/participants/export?${exportParams.toString()}`} prefetch={false}>
            <Download className="size-4" aria-hidden /> Download filtered
          </ButtonLink>
        </div>
      </div>

      {tab === "pending" && (
        <div className="mb-4">
          <ApproveAllButton eventId={eventId} pending={counts.pending} />
        </div>
      )}

      <ImportPanel eventId={eventId} />

      {items.length === 0 ? (
        <EmptyState
          icon={<Users />}
          title={sp.q || filter !== "all" || ticket ? "No guests match your search or filter" : `No guests in ${TAB_LABEL[tab]}`}
          description={
            sp.q || filter !== "all" || ticket || tab !== "going"
              ? undefined
              : "Guests appear here when they register on the event page, or when you import a CSV with name and email columns."
          }
        />
      ) : (
        <TableWrap>
          <thead>
            <tr>
              <th className={th}>Name</th>
              <th className={th}>Email</th>
              <th className={th}>Status</th>
              {multipleTickets && <th className={th}>Ticket</th>}
              <th className={th}>Attendance</th>
              <th className={th}>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((r) => (
              <tr key={r.id}>
                <td className={`${td} font-medium`}>
                  {r.name}
                  {r.organization && <span className="block text-xs font-normal text-muted">{r.organization}</span>}
                </td>
                <td className={td}>{r.participant.email}</td>
                <td className={td}>
                  <span className="flex flex-wrap gap-1">
                    <Badge tone={STATUS_TONE[r.status]}>{statusText(r.status, r.notGoingReason)}</Badge>
                    {r.source === "FORM" && <Badge>Form</Badge>}
                  </span>
                </td>
                {multipleTickets && <td className={td}>{r.ticketType.name}</td>}
                <td className={td}>
                  {r.status !== "GOING" ? (
                    <span className="text-muted">—</span>
                  ) : multi ? (
                    <Badge tone={r.daysAttended === totalDays ? "ok" : r.daysAttended > 0 ? "brand" : "neutral"}>
                      {r.daysAttended} of {totalDays} days
                    </Badge>
                  ) : (
                    <Badge tone={r.present ? "ok" : "neutral"}>{r.present ? "Present" : "Absent"}</Badge>
                  )}
                </td>
                <td className={`${td} text-right`}>
                  <div className="flex flex-wrap items-center justify-end gap-1">
                    <DecisionButtons eventId={eventId} guest={{ id: r.id, status: r.status, name: r.name }} />
                    <GuestDetailButton
                      eventId={eventId}
                      guest={{
                        id: r.id,
                        registrationId: r.registrationId,
                        status: r.status,
                        notGoingReason: r.notGoingReason,
                        source: r.source,
                        createdAt: r.createdAt,
                        ticketName: multipleTickets ? r.ticketType.name : null,
                        name: r.name,
                        email: r.participant.email,
                        phone: r.phone,
                        organization: r.organization,
                        role: r.role,
                        answers: r.answers,
                        currentQuestionIds: questionIds,
                        daysAttended: r.daysAttended,
                        totalDays,
                        certificates: r.certificates,
                      }}
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}
      <Pagination page={page} pageSize={pageSize} total={total} hrefFor={(p) => query({ page: String(p) })} />
    </>
  );
}
