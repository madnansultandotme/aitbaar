import Link from "next/link";
import { requirePageAdmin } from "@/lib/auth/authorization";
import { listOrganizers } from "@/server/services/organizer.service";
import { Badge, Button, ButtonLink, EmptyState, formatDate, Input, PageHeader, Pagination, TableWrap, td, th } from "@/components/ui";

export const metadata = { title: "Organizers" };

export default async function OrganizersPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const admin = await requirePageAdmin();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const { items, total, pageSize } = await listOrganizers(admin, { q: sp.q, page });

  return (
    <>
      <PageHeader title="Organizers" description="Review organizer activity, suspend access, or schedule account deletion while preserving event and certificate records." />
      <form className="mb-4 flex max-w-md gap-2" role="search">
        <Input name="q" defaultValue={sp.q} placeholder="Search name, email or page address" aria-label="Search organizers" />
        <Button type="submit" variant="secondary">Search</Button>
      </form>
      {items.length === 0 ? (
        <EmptyState
          title={sp.q ? "No organizers match your search" : "No organizers yet"}
          description={sp.q ? undefined : "Organizers appear here after they create an account at /auth/register."}
          action={sp.q ? <ButtonLink variant="secondary" href="/admin/organizers">Clear search</ButtonLink> : undefined}
        />
      ) : (
        <TableWrap>
          <thead>
            <tr>
              <th className={th}>Organizer</th>
              <th className={th}>Joined</th>
              <th className={th}>Events</th>
              <th className={th}>Templates</th>
              <th className={th}>Certificates</th>
              <th className={th}>Status</th>
            </tr>
          </thead>
          <tbody>
            {items.map((o) => (
              <tr key={o.id}>
                <td className={td}>
                  <Link href={`/admin/organizers/${o.id}`} className="font-medium text-brand underline">{o.name}</Link>
                  <div className="text-xs text-muted">{o.email}</div>
                </td>
                <td className={td}>{formatDate(o.createdAt)}</td>
                <td className={`${td} tabular-nums`}>{o._count.events}</td>
                <td className={`${td} tabular-nums`}>{o._count.templates}</td>
                <td className={`${td} tabular-nums`}>{o.certificates}</td>
                <td className={td}>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge tone={o.deletedAt ? "warn" : o.suspendedAt ? "bad" : "ok"}>
                      {o.deletedAt ? "Deletion scheduled" : o.suspendedAt ? "Suspended" : "Active"}
                    </Badge>
                    {o.deletedAt && o.suspendedAt && <Badge tone="bad">Suspended</Badge>}
                    {!o.emailVerified && <Badge>Unverified</Badge>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}
      <Pagination
        page={page}
        pageSize={pageSize}
        total={total}
        hrefFor={(p) => `?page=${p}${sp.q ? `&q=${encodeURIComponent(sp.q)}` : ""}`}
      />
    </>
  );
}
