import { requirePageAdmin } from "@/lib/auth/authorization";
import { listOrganizers } from "@/server/services/organizer.service";
import { Button, ButtonLink, Input, PageHeader } from "@/components/ui";
import { EmptyStateIllustration } from "@/components/visual";
import { OrganizerBulkTable } from "@/features/platform/organizer-bulk-table";

export const metadata = { title: "Organizers" };

export default async function OrganizersPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const admin = await requirePageAdmin();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const { items, total, pageSize } = await listOrganizers(admin, { q: sp.q, page });

  return (
    <>
      <PageHeader
        eyebrow="Platform admin"
        title="Organizers"
        description="Review organizer activity, suspend access, or schedule account deletion while preserving event and certificate records."
      />
      <form className="mb-4 flex max-w-md gap-2" role="search">
        <Input name="q" defaultValue={sp.q} placeholder="Search name, email or page address" aria-label="Search organizers" />
        <Button type="submit" variant="secondary">Search</Button>
      </form>
      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line bg-white/80 px-6 py-12 text-center">
          <EmptyStateIllustration variant="leaderboard" className="mb-3" />
          <p className="text-base font-semibold text-ink">{sp.q ? "No organizers match your search" : "No organizers yet"}</p>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-muted">
            {sp.q
              ? "Try a different name, email, or page address."
              : "Organizers appear here after they create an account at /auth/register."}
          </p>
          {sp.q && (
            <div className="mt-5 flex justify-center">
              <ButtonLink variant="secondary" href="/admin/organizers">Clear search</ButtonLink>
            </div>
          )}
        </div>
      ) : (
        <OrganizerBulkTable items={items} page={page} pageSize={pageSize} total={total} query={sp.q} />
      )}
    </>
  );
}
