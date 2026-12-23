import Link from "next/link";
import {
  ArrowRight,
  Ban,
  CalendarDays,
  FileBadge2,
  Radio,
  ShieldCheck,
  UserCheck,
  Users,
  UsersRound,
} from "lucide-react";
import { requirePageAdmin } from "@/lib/auth/authorization";
import { getPlatformSummary } from "@/server/services/organizer.service";
import { listAuditLogs } from "@/server/services/audit.service";
import { Badge, ButtonLink, Card, EmptyState, formatDate, formatDateTime, PageHeader, StatCard, TableWrap, td, th } from "@/components/ui";
import { EventStatusBadge } from "@/features/events/status-badge";

export const metadata = { title: "Platform overview" };

export default async function PlatformOverviewPage() {
  const admin = await requirePageAdmin();
  const [p, activity] = await Promise.all([getPlatformSummary(admin), listAuditLogs(admin, { page: 1, pageSize: 8 })]);

  return (
    <>
      <PageHeader
        title="Platform overview"
        description="Everything happening across all organizers. You oversee the platform here; organizers run their own events from their dashboard."
        actions={<ButtonLink variant="secondary" href="/admin/organizers">Manage organizers</ButtonLink>}
      />

      <section aria-labelledby="orgs-heading">
        <h2 id="orgs-heading" className="mb-3 text-lg font-semibold">Organizers</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Organizers" value={p.organizers} icon={<UsersRound />} />
          <StatCard label="New (30 days)" value={p.newOrganizers} icon={<UserCheck />} />
          <StatCard label="Suspended" value={p.suspended} icon={<Ban />} hint={p.suspended ? "Review in Organizers" : undefined} />
          <StatCard label="Templates" value={p.templates} icon={<ShieldCheck />} />
        </div>
      </section>

      <section aria-labelledby="platform-heading" className="mt-10">
        <h2 id="platform-heading" className="mb-3 text-lg font-semibold">Activity</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Events" value={p.events} icon={<CalendarDays />} hint={`${p.liveEvents} with check-in open`} />
          <StatCard label="Registrations" value={p.registrations} icon={<Users />} />
          <StatCard label="Check-ins" value={p.attendance} icon={<UserCheck />} />
          <StatCard label="Certificates" value={p.certificates} icon={<FileBadge2 />} hint={p.revoked ? `${p.revoked} revoked` : undefined} />
        </div>
      </section>

      {p.live.length > 0 && (
        <section aria-labelledby="live-heading" className="mt-10">
          <h2 id="live-heading" className="mb-3 flex items-center gap-2 text-lg font-semibold">
            <Radio className="size-5 text-ok" aria-hidden /> Check-in open now
          </h2>
          <div className="grid gap-3 md:grid-cols-2">
            {p.live.map((e) => (
              <Card key={e.id} className="flex items-center justify-between gap-4 p-4">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{e.name}</p>
                  <p className="text-sm text-muted">
                    {e.createdBy.name} · {e.present} of {e._count.registrations} checked in
                  </p>
                </div>
                <ButtonLink variant="secondary" href={`/admin/events/${e.id}`}>View</ButtonLink>
              </Card>
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="recent-orgs-heading" className="mt-10">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id="recent-orgs-heading" className="text-lg font-semibold">Newest organizers</h2>
          <Link href="/admin/organizers" className="inline-flex items-center gap-1 text-sm font-medium text-brand underline">
            All organizers <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
        {p.recentOrganizers.length === 0 ? (
          <EmptyState title="No organizers yet" description="Organizers appear here after they create an account." />
        ) : (
          <TableWrap>
            <thead>
              <tr>
                <th className={th}>Organizer</th>
                <th className={th}>Joined</th>
                <th className={th}>Events</th>
                <th className={th}>Status</th>
              </tr>
            </thead>
            <tbody>
              {p.recentOrganizers.map((o) => (
                <tr key={o.id}>
                  <td className={td}>
                    <Link href={`/admin/organizers/${o.id}`} className="font-medium text-brand underline">{o.name}</Link>
                    <div className="text-xs text-muted">{o.email}</div>
                  </td>
                  <td className={td}>{formatDate(o.createdAt)}</td>
                  <td className={`${td} tabular-nums`}>{o._count.events}</td>
                  <td className={td}>
                    <Badge tone={o.suspendedAt ? "bad" : "ok"}>{o.suspendedAt ? "Suspended" : "Active"}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        )}
      </section>

      <section aria-labelledby="recent-events-heading" className="mt-10">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id="recent-events-heading" className="text-lg font-semibold">Recent events</h2>
          <Link href="/admin/events" className="inline-flex items-center gap-1 text-sm font-medium text-brand underline">
            All events <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
        {p.recentEvents.length === 0 ? (
          <EmptyState title="No events yet" />
        ) : (
          <TableWrap>
            <thead>
              <tr>
                <th className={th}>Event</th>
                <th className={th}>Organizer</th>
                <th className={th}>Registered</th>
                <th className={th}>Present</th>
                <th className={th}>Certificates</th>
                <th className={th}>Status</th>
              </tr>
            </thead>
            <tbody>
              {p.recentEvents.map((e) => (
                <tr key={e.id}>
                  <td className={td}>
                    <Link href={`/admin/events/${e.id}`} className="font-medium text-brand underline">{e.name}</Link>
                  </td>
                  <td className={td}>{e.createdBy.name}</td>
                  <td className={`${td} tabular-nums`}>{e._count.registrations}</td>
                  <td className={`${td} tabular-nums`}>{e.present}</td>
                  <td className={`${td} tabular-nums`}>{e._count.certificates}</td>
                  <td className={td}><EventStatusBadge status={e.status} /></td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        )}
      </section>

      <section aria-labelledby="audit-heading" className="mt-10">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id="audit-heading" className="text-lg font-semibold">Latest activity</h2>
          <Link href="/admin/audit-logs" className="inline-flex items-center gap-1 text-sm font-medium text-brand underline">
            Audit logs <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
        {activity.items.length === 0 ? (
          <EmptyState title="No activity recorded yet" />
        ) : (
          <ul className="divide-y divide-line rounded-lg border border-line bg-white text-sm">
            {activity.items.map((l) => (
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
      </section>
    </>
  );
}
