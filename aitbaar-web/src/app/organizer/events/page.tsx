import Link from "next/link";
import { requirePageUser } from "@/lib/auth/authorization";
import { listEvents } from "@/server/services/event.service";
import { ensureOrganizerProfile } from "@/server/services/organizer-profile.service";
import { eventPublicPath } from "@/lib/qr";
import { PUBLIC_EVENT_STATUSES } from "@/lib/public-pages";
import { ButtonLink, formatDate, Input, NewTabHint, PageHeader, Pagination, TableWrap, td, th, Button } from "@/components/ui";
import { EmptyStateIllustration } from "@/components/visual";
import { EventStatusBadge } from "@/features/events/status-badge";

export const metadata = { title: "Events" };

export default async function EventsPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const user = await requirePageUser();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const [{ events, total, pageSize }, profile] = await Promise.all([
    listEvents(user, { page, q: sp.q }),
    ensureOrganizerProfile(user),
  ]);

  return (
    <>
      <PageHeader
        eyebrow="Organizer workspace"
        title="Events"
        actions={<ButtonLink href="/organizer/events/new">New event</ButtonLink>}
        description="Every event with its registration, attendance and certificate counts."
      />
      <form className="mb-4 flex max-w-md gap-2" role="search">
        <Input name="q" defaultValue={sp.q} placeholder="Search events" aria-label="Search events" />
        <Button type="submit" variant="secondary">Search</Button>
      </form>
      {events.length === 0 ? (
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
        <TableWrap>
          <thead>
            <tr>
              <th className={th}>Event</th>
              <th className={th}>Date</th>
              <th className={th}>Registered</th>
              <th className={th}>Present</th>
              <th className={th}>Certificates</th>
              <th className={th}>Status</th>
              <th className={th}>Share</th>
            </tr>
          </thead>
          <tbody>
            {events.map((e) => (
              <tr key={e.id} className="transition-colors hover:bg-surface/40">
                <td className={td}>
                  <Link href={`/organizer/events/${e.id}`} className="font-semibold text-ink transition-colors hover:text-brand">
                    {e.name}
                  </Link>
                </td>
                <td className={td}>
                  <span className="whitespace-nowrap">{formatDate(e.date)}</span>
                  {e._count.days > 1 && <span className="ml-2 text-xs text-muted">{e._count.days} days</span>}
                </td>
                <td className={`${td} tabular-nums`}>{e._count.registrations}</td>
                <td className={`${td} tabular-nums`}>{e.present}</td>
                <td className={`${td} tabular-nums`}>{e._count.certificates}</td>
                <td className={td}>
                  <EventStatusBadge status={e.status} />
                </td>
                <td className={td}>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
                    {PUBLIC_EVENT_STATUSES.includes(e.status) && (
                      <Link href={eventPublicPath(profile.slug, e.slug)} target="_blank" rel="noreferrer" className="font-medium text-brand transition-colors hover:text-brand-hover hover:underline">
                        Public page
                        <NewTabHint />
                      </Link>
                    )}
                    <Link href={`/organizer/events/${e.id}/checkin`} className="font-medium text-muted transition-colors hover:text-brand hover:underline">
                      Check-in QR
                    </Link>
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
        hrefFor={(p) => `/organizer/events?page=${p}${sp.q ? `&q=${encodeURIComponent(sp.q)}` : ""}`}
      />
    </>
  );
}
