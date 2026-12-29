import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { requirePageAdmin } from "@/lib/auth/authorization";
import { AppError } from "@/lib/errors";
import { getOrganizerDetail } from "@/server/services/organizer.service";
import { organizerPath } from "@/lib/qr";
import {
  Badge, BackLink, ButtonLink, Card, EmptyState, formatDate, formatDateTime, Notice, PageHeader, StatCard, TableWrap, td, th,
} from "@/components/ui";
import { EventStatusBadge } from "@/features/events/status-badge";
import { SuspensionForm } from "@/features/platform/suspension-form";
import { AccountDeletionForm } from "@/features/platform/account-deletion-form";
import { restoreDeadline } from "@/lib/auth/account-state";

export const metadata = { title: "Organizer" };

export default async function OrganizerDetailPage({ params }: { params: Promise<{ userId: string }> }) {
  const admin = await requirePageAdmin();
  const { userId } = await params;
  const detail = await getOrganizerDetail(admin, userId).catch((e) => {
    if (e instanceof AppError) return null;
    throw e;
  });
  if (!detail) notFound();
  const { user, events, certificates, history } = detail;
  const suspended = Boolean(user.suspendedAt);
  const deletionScheduled = Boolean(user.deletedAt);

  return (
    <>
      <BackLink href="/admin/organizers">All organizers</BackLink>
      <PageHeader
        title={user.name}
        description={user.email}
        actions={
          user.organizerProfile && !suspended && !deletionScheduled ? (
            <ButtonLink variant="secondary" href={organizerPath(user.organizerProfile.slug)} target="_blank" rel="noreferrer">
              <ExternalLink className="size-4" aria-hidden /> Public page
            </ButtonLink>
          ) : undefined
        }
      />

      <div className="mb-8 flex flex-wrap items-center gap-2">
        <Badge tone={deletionScheduled ? "warn" : suspended ? "bad" : "ok"}>
          {deletionScheduled ? "Deletion scheduled" : suspended ? "Suspended" : "Active"}
        </Badge>
        {suspended && deletionScheduled && <Badge tone="bad">Suspended</Badge>}
        <Badge tone={user.emailVerified ? "ok" : "neutral"}>{user.emailVerified ? "Email verified" : "Email unverified"}</Badge>
        <span className="text-sm text-muted">Joined {formatDate(user.createdAt)}</span>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Events" value={events.length} />
        <StatCard label="Templates" value={user._count.templates} />
        <StatCard label="Certificates issued" value={certificates} />
        <StatCard label="Page address" value={<span className="text-base">{user.organizerProfile ? `/o/${user.organizerProfile.slug}` : "None yet"}</span>} />
      </div>

      <Card className="mt-8 p-5 sm:p-6">
        <h2 className="mb-1 text-base font-semibold">Account controls</h2>
        {deletionScheduled && user.deletedAt ? (
          <div className="mt-3">
            <Notice tone="warn">
              Deletion was requested on {formatDateTime(user.deletedAt)}. The account can be restored until {formatDateTime(restoreDeadline(user.deletedAt))}; after that, the scheduled cleanup anonymizes personal details. Events and certificates are retained.
            </Notice>
          </div>
        ) : (
          <div className="mt-4 grid gap-6 lg:grid-cols-2">
            <section aria-labelledby="suspension-heading">
              <h3 id="suspension-heading" className="mb-2 text-sm font-semibold">Suspend or restore access</h3>
              {suspended && user.suspendedAt && (
                <div className="mb-3">
                  <Notice tone="bad">Suspended on {formatDateTime(user.suspendedAt)}. They cannot sign in, and their public pages and check-in links are offline.</Notice>
                </div>
              )}
              <SuspensionForm userId={user.id} suspended={suspended} />
            </section>
            <section aria-labelledby="deletion-heading" className="border-t border-line pt-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
              <h3 id="deletion-heading" className="mb-2 text-sm font-semibold">Delete organizer account</h3>
              <AccountDeletionForm userId={user.id} email={user.email} />
            </section>
          </div>
        )}
        {history.length > 0 && (
          <div className="mt-6 border-t border-line pt-4">
            <p className="mb-2 text-sm font-semibold">History</p>
            <ul className="space-y-1 text-sm text-muted">
              {history.map((h) => {
                const label = h.action === "ORGANIZER_SUSPENDED"
                  ? "Suspended"
                  : h.action === "ORGANIZER_REACTIVATED"
                    ? "Reactivated"
                    : h.action === "ACCOUNT_RESTORED"
                      ? "Account restored"
                      : "Account deletion scheduled";
                const reason = (h.metadata as { reason?: string | null } | null)?.reason;
                return (
                  <li key={h.id}>
                    {formatDateTime(h.createdAt)} · {label} by {h.user?.name ?? "system"}{reason ? ` — ${reason}` : ""}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </Card>

      <h2 className="mt-10 mb-3 text-lg font-semibold">Events</h2>
      {events.length === 0 ? (
        <EmptyState title="No events yet" />
      ) : (
        <TableWrap>
          <thead>
            <tr>
              <th className={th}>Event</th>
              <th className={th}>Date</th>
              <th className={th}>Registered</th>
              <th className={th}>Present</th>
              <th className={th}>Certificates</th>
              <th className={th}>Status</th>
            </tr>
          </thead>
          <tbody>
            {events.map((e) => (
              <tr key={e.id}>
                <td className={td}>
                  <Link href={`/admin/events/${e.id}`} className="font-medium text-brand underline">{e.name}</Link>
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
    </>
  );
}
