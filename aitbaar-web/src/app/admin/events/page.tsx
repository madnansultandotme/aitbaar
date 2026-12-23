import Link from "next/link";
import { requirePageAdmin } from "@/lib/auth/authorization";
import { listAllEvents } from "@/server/services/organizer.service";
import { EVENT_STATUS_LABEL } from "@/features/events/state";
import { Badge, Button, ButtonLink, EmptyState, formatDate, Input, PageHeader, Pagination, Select, TableWrap, td, th } from "@/components/ui";
import { EventStatusBadge } from "@/features/events/status-badge";
import type { EventStatus } from "@/generated/prisma/client";

export const metadata = { title: "All events" };

const STATUSES = Object.keys(EVENT_STATUS_LABEL) as EventStatus[];

export default async function AdminEventsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  const admin = await requirePageAdmin();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const status = STATUSES.find((s) => s === sp.status);
  const { items, total, pageSize } = await listAllEvents(admin, { q: sp.q, status, page });
  const qs = (p: number) =>
    `?page=${p}${sp.q ? `&q=${encodeURIComponent(sp.q)}` : ""}${status ? `&status=${status}` : ""}`;

  return (
    <>
      <PageHeader title="All events" description="Every event across all organizers. Organizers run their own events; open one here to review it." />
      <form className="mb-4 flex flex-wrap gap-2" role="search">
        <Input name="q" defaultValue={sp.q} placeholder="Search event or organizer" aria-label="Search events" className="max-w-xs" />
        <Select name="status" defaultValue={status ?? ""} aria-label="Filter by status" className="w-48">
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{EVENT_STATUS_LABEL[s]}</option>
          ))}
        </Select>
        <Button type="submit" variant="secondary">Apply</Button>
      </form>
      {items.length === 0 ? (
        <EmptyState
          title={sp.q || status ? "No events match your search or filter" : "No events yet"}
          description={sp.q || status ? undefined : "Events appear here after organizers create them."}
          action={sp.q || status ? <ButtonLink variant="secondary" href="/admin/events">Clear search and filter</ButtonLink> : undefined}
        />
      ) : (
        <TableWrap>
          <thead>
            <tr>
              <th className={th}>Event</th>
              <th className={th}>Organizer</th>
              <th className={th}>Date</th>
              <th className={th}>Registered</th>
              <th className={th}>Present</th>
              <th className={th}>Certificates</th>
              <th className={th}>Status</th>
            </tr>
          </thead>
          <tbody>
            {items.map((e) => (
              <tr key={e.id}>
                <td className={td}>
                  <Link href={`/admin/events/${e.id}`} className="font-medium text-brand underline">{e.name}</Link>
                </td>
                <td className={td}>
                  <Link href={`/admin/organizers/${e.createdBy.id}`} className="underline">{e.createdBy.name}</Link>
                  {e.createdBy.suspendedAt && <span className="ml-2"><Badge tone="bad">Suspended</Badge></span>}
                </td>
                <td className={td}>{formatDate(e.date)}</td>
                <td className={`${td} tabular-nums`}>{e._count.registrations}</td>
                <td className={`${td} tabular-nums`}>{e.present}</td>
                <td className={`${td} tabular-nums`}>{e._count.certificates}</td>
                <td className={td}><EventStatusBadge status={e.status} /></td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}
      <Pagination page={page} pageSize={pageSize} total={total} hrefFor={qs} />
    </>
  );
}
