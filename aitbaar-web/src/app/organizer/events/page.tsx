import { requirePageUser } from "@/lib/auth/authorization";
import { listEvents } from "@/server/services/event.service";
import { ensureOrganizerProfile } from "@/server/services/organizer-profile.service";
import { eventPublicPath } from "@/lib/qr";
import { PUBLIC_EVENT_STATUSES } from "@/lib/public-pages";
import { Button, ButtonLink, Input, PageHeader, Pagination } from "@/components/ui";
import { EmptyStateIllustration } from "@/components/visual";
import { EventsExplorer, type OrganizerEventRow } from "@/features/events/events-explorer";

export const metadata = { title: "Events" };

export default async function EventsPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const user = await requirePageUser();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const [{ events, total, pageSize }, profile] = await Promise.all([
    listEvents(user, { page, q: sp.q }),
    ensureOrganizerProfile(user),
  ]);

  const rows: OrganizerEventRow[] = events.map((e) => ({
    id: e.id,
    name: e.name,
    slug: e.slug,
    date: e.date.toISOString(),
    location: e.location,
    city: e.city,
    category: e.category,
    status: e.status,
    attendanceStatus: e.attendanceStatus,
    heroImage: e.heroImage,
    registrationCapacity: e.registrationCapacity,
    present: e.present,
    registered: e._count.registrations,
    certificates: e._count.certificates,
    daysCount: e._count.days,
    isPublic: PUBLIC_EVENT_STATUSES.includes(e.status),
    publicPath: eventPublicPath(profile.slug, e.slug),
  }));

  return (
    <>
      <PageHeader
        eyebrow="Organizer workspace"
        title="Events"
        actions={<ButtonLink href="/organizer/events/new">New event</ButtonLink>}
        description="Explore your events, check turnout, filter by status, and jump straight into check-in or guest management."
      />
      <form className="mb-4 flex max-w-md gap-2" role="search">
        <Input name="q" defaultValue={sp.q} placeholder="Search events by name" aria-label="Search events" />
        <Button type="submit" variant="secondary">Search</Button>
        {sp.q && (
          <ButtonLink variant="ghost" href="/organizer/events">Clear</ButtonLink>
        )}
      </form>
      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line bg-white/80 px-6 py-12 text-center">
          <EmptyStateIllustration variant="events" className="mb-3" />
          <p className="text-base font-semibold text-ink">{sp.q ? "No events match your search" : "No events yet"}</p>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-muted">
            {sp.q
              ? `Nothing matches “${sp.q}”. Try a different word or clear the search.`
              : "Create your first event to start collecting registrations, tracking attendance, and issuing certificates."}
          </p>
          <div className="mt-5 flex justify-center">
            {sp.q ? (
              <ButtonLink variant="secondary" href="/organizer/events">Clear search</ButtonLink>
            ) : (
              <ButtonLink href="/organizer/events/new">Create an event</ButtonLink>
            )}
          </div>
        </div>
      ) : (
        <EventsExplorer events={rows} hasMorePages={total > pageSize} />
      )}
      <Pagination
        page={page}
        pageSize={pageSize}
        total={total}
        hrefFor={(p) => `/organizer/events?page=${p}${sp.q ? `&q=${encodeURIComponent(sp.q)}` : ""}`}
      />
    </>
  );
}
