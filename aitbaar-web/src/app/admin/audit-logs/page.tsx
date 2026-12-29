import { requirePageAdmin } from "@/lib/auth/authorization";
import { listAuditLogs } from "@/server/services/audit.service";
import { Badge, formatDateTime, PageHeader, Pagination, TableWrap, td, th } from "@/components/ui";
import { EmptyStateIllustration } from "@/components/visual";

export const metadata = { title: "Audit logs" };

export default async function AuditLogsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const admin = await requirePageAdmin();
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const { items, total, pageSize } = await listAuditLogs(admin, { page });
  return (
    <>
      <PageHeader
        eyebrow="Platform admin"
        title="Audit logs"
        description="A read-only record of important actions. Entries cannot be edited or deleted."
      />
      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line bg-white/80 px-6 py-12 text-center">
          <EmptyStateIllustration variant="certificates" className="mb-3" />
          <p className="text-base font-semibold text-ink">No activity recorded yet</p>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-muted">Important platform actions will appear here automatically.</p>
        </div>
      ) : (
        <TableWrap>
          <thead>
            <tr>
              <th className={th}>Time</th>
              <th className={th}>Action</th>
              <th className={th}>Actor</th>
              <th className={th}>Entity</th>
              <th className={th}>Details</th>
            </tr>
          </thead>
          <tbody>
            {items.map((l) => (
              <tr key={l.id} className="transition-colors hover:bg-surface/40">
                <td className={`${td} whitespace-nowrap tabular-nums`}>{formatDateTime(l.createdAt)}</td>
                <td className={td}><Badge tone="brand">{l.action.replaceAll("_", " ").toLowerCase()}</Badge></td>
                <td className={td}>{l.user ? l.user.name : <span className="text-muted">Participant (self-service)</span>}</td>
                <td className={`${td} font-mono text-xs`}>{l.entityType}</td>
                {/* Wrapped, not truncated: a title tooltip is unreachable by keyboard and on touch screens. */}
                <td className={`${td} max-w-sm font-mono text-xs break-all text-muted`}>
                  {l.metadata ? JSON.stringify(l.metadata) : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}
      <Pagination page={page} pageSize={pageSize} total={total} hrefFor={(p) => `?page=${p}`} />
    </>
  );
}
