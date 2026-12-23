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

  return (
    <>
      <BackLink href="/admin/organizers">All organizers</BackLink>
      <PageHeader
        title={user.name}
        description={user.email}
        actions={
          user.organizerProfile && !suspended ? (
            <ButtonLink variant="secondary" href={organizerPath(user.organizerProfile.slug)} target="_blank" rel="noreferrer">
              <ExternalLink className="size-4" aria-hidden /> Public page
            </ButtonLink>
          ) : undefined
        }
      />

      <div className="mb-8 flex flex-wrap items-center gap-2">
        <Badge tone={suspended ? "bad" : "ok"}>{suspended ? "Suspended" : "Active"}</Badge>
        <Badge tone={user.emailVerified ? "ok" : "neutral"}>{user.emailVerified ? "Email verified" : "Email unverified"}</Badge>
        <span className="text-sm text-muted">Joined {formatDate(user.createdAt)}</span>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Events" value={events.length} />
        <StatCard label="Templates" value={user._count.templates} />
        <StatCard label="Certificates issued" value={certificates} />
        <StatCard label="Page address" value={<span className="text-base">{user.organizerProfile ? `/o/${user.organizerProfile.slug}` : "None yet"}</span>} />
      </div>

      <Card className="mt-8 p-5">
        <h2 className="mb-1 text-base font-semibold">Account access</h2>
        {suspended && user.suspendedAt && (
          <div className="mb-3">
            <Notice tone="bad">Suspended on {formatDateTime(user.suspendedAt)}. They cannot sign in, and their public pages and check-in links are offline.</Notice>
          </div>
        )}
        <SuspensionForm userId={user.id} suspended={suspended} />
        {history.length > 0 && (
          <div className="mt-6 border-t border-line pt-4">
            <p className="mb-2 text-sm font-semibold">History</p>
            <ul className="space-y-1 text-sm text-muted">
              {history.map((h) => (
                <li key={h.id}>
                  {formatDateTime(h.createdAt)} · {h.action === "ORGANIZER_SUSPENDED" ? "Suspended" : "Reactivated"} by {h.user?.name ?? "system"}
                  {h.action === "ORGANIZER_SUSPENDED" && (h.metadata as { reason?: string | null } | null)?.reason
                    ? ` — ${(h.metadata as { reason: string }).reason}`
                    : ""}
                </li>
              ))}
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
