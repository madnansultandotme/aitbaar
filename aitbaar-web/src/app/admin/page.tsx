import Link from "next/link";
import {
  Activity,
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
import { Badge, ButtonLink, Card, formatDate, formatDateTime, PageHeader, ProgressBar, StatCard, TableWrap, td, th } from "@/components/ui";
import { EmptyStateIllustration, StatusIndicator } from "@/components/visual";
import { EventStatusBadge } from "@/features/events/status-badge";

export const metadata = { title: "Platform overview" };

export default async function PlatformOverviewPage() {
  const admin = await requirePageAdmin();
  const [p, activity] = await Promise.all([getPlatformSummary(admin), listAuditLogs(admin, { page: 1, pageSize: 8 })]);

  return (
    <>
      <PageHeader
        eyebrow="Platform admin"
        title="Platform overview"
        description="Everything happening across all organizers. You oversee the platform here; organizers run their own events from their dashboard."
        actions={<ButtonLink variant="secondary" href="/admin/organizers">Manage organizers</ButtonLink>}
      />

      <section aria-labelledby="orgs-heading">
        <h2 id="orgs-heading" className="mb-3 text-lg font-semibold text-ink">Organizers</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Organizers" value={p.organizers} icon={<UsersRound />} />
          <StatCard label="New (30 days)" value={p.newOrganizers} icon={<UserCheck />} />
          <StatCard label="Suspended" value={p.suspended} icon={<Ban />} hint={p.suspended ? "Review in Organizers" : undefined} />
          <StatCard label="Templates" value={p.templates} icon={<ShieldCheck />} />
        </div>
      </section>

      <section aria-labelledby="platform-heading" className="mt-10">
        <h2 id="platform-heading" className="mb-3 text-lg font-semibold text-ink">Activity</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Events" value={p.events} icon={<CalendarDays />} hint={`${p.liveEvents} with check-in open`} />
          <StatCard label="Registrations" value={p.registrations} icon={<Users />} />
          <StatCard label="Check-ins" value={p.attendance} icon={<UserCheck />} />
          <StatCard label="Certificates" value={p.certificates} icon={<FileBadge2 />} hint={p.revoked ? `${p.revoked} revoked` : undefined} />
        </div>
      </section>

      {p.live.length > 0 && (
        <section aria-labelledby="live-heading" className="mt-10">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 id="live-heading" className="flex items-center gap-2 text-lg font-semibold text-ink">
              <Radio className="size-5 text-ok" aria-hidden /> Check-in open now
            </h2>
            <StatusIndicator tone="live" label={`${p.live.length} live`} />
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {p.live.map((e) => (
              <Card key={e.id} className="space-y-3 p-4 transition-colors hover:border-brand/35 sm:p-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-ink">{e.name}</p>
                    <p className="mt-0.5 text-sm text-muted">
                      {e.createdBy.name} · <span className="tabular-nums font-medium text-ink">{e.present}</span> of <span className="tabular-nums">{e._count.registrations}</span> checked in
                    </p>
                  </div>
                  <ButtonLink variant="secondary" href={`/admin/events/${e.id}`}>View</ButtonLink>
                </div>
                {e._count.registrations > 0 && (
                  <ProgressBar value={e.present} max={e._count.registrations} label={`${e.name} check-in turnout`} />
                )}
              </Card>
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="recent-orgs-heading" className="mt-10">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id="recent-orgs-heading" className="text-lg font-semibold text-ink">Newest organizers</h2>
          <Link href="/admin/organizers" className="inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-brand transition-colors hover:text-brand-hover">
            All organizers <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
        {p.recentOrganizers.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line bg-white/80 px-6 py-10 text-center">
            <EmptyStateIllustration variant="leaderboard" className="mb-3" />
            <p className="text-base font-semibold text-ink">No organizers yet</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted">Organizers appear here after they create an account.</p>
          </div>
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
                <tr key={o.id} className="transition-colors hover:bg-surface/40">
                  <td className={td}>
                    <Link href={`/admin/organizers/${o.id}`} className="font-semibold text-ink transition-colors hover:text-brand">{o.name}</Link>
                    <div className="text-xs text-muted">{o.email}</div>
                  </td>
                  <td className={td}>{formatDate(o.createdAt)}</td>
                  <td className={`${td} tabular-nums`}>{o._count.events}</td>
                  <td className={td}>
                    <Badge tone={o.suspendedAt ? "bad" : "ok"} dot>{o.suspendedAt ? "Suspended" : "Active"}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        )}
      </section>

      <section aria-labelledby="recent-events-heading" className="mt-10">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id="recent-events-heading" className="text-lg font-semibold text-ink">Recent events</h2>
          <Link href="/admin/events" className="inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-brand transition-colors hover:text-brand-hover">
            All events <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
        {p.recentEvents.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line bg-white/80 px-6 py-10 text-center">
            <EmptyStateIllustration variant="events" className="mb-3" />
            <p className="text-base font-semibold text-ink">No events yet</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted">Events created by organizers will appear here.</p>
          </div>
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
                <tr key={e.id} className="transition-colors hover:bg-surface/40">
                  <td className={td}>
                    <Link href={`/admin/events/${e.id}`} className="font-semibold text-ink transition-colors hover:text-brand">{e.name}</Link>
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
          <h2 id="audit-heading" className="text-lg font-semibold text-ink">Latest activity</h2>
          <Link href="/admin/audit-logs" className="inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-brand transition-colors hover:text-brand-hover">
            Audit logs <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
        {activity.items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line bg-white/80 px-6 py-10 text-center">
            <EmptyStateIllustration variant="certificates" className="mb-3" />
            <p className="text-base font-semibold text-ink">No activity recorded yet</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted">Important platform actions are logged automatically.</p>
          </div>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white text-sm">
            {activity.items.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-surface/40">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand" aria-hidden>
                    <Activity className="size-3.5" />
                  </span>
                  <Badge tone="brand">{l.action.replaceAll("_", " ").toLowerCase()}</Badge>
                  <span className="text-muted">{l.user ? `by ${l.user.name}` : "self-service"}</span>
                </span>
                <span className="text-xs tabular-nums text-muted">{formatDateTime(l.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
