import Link from "next/link";
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth/authorization";
import { db } from "@/lib/db/client";
import { activeOwnerWhere } from "@/lib/auth/account-state";
import { SiteHeader } from "@/components/site/site-header";
import { SiteFooter } from "@/components/site/site-footer";
import { EventsGrid, type LandingEvent } from "@/features/landing/events-grid";
import { EventsGridSkeleton } from "@/features/landing/events-grid-skeleton";
import { Button, Field, Select } from "@/components/ui";
import { EVENT_CATEGORY_LABEL, EVENT_CATEGORY_OPTIONS, EVENT_CATEGORY_VALUES } from "@/lib/events/categories";
import type { EventCategory } from "@/generated/prisma/client";

export const metadata = {
  title: "Discover Events | Aitbaar",
  description:
    "Discover meetups, workshops, and experiences. Find your community, attend events, and earn verifiable certificates.",
};

async function EventsFeed({ isSignedIn, category }: { isSignedIn: boolean; category: EventCategory | null }) {
  let events: LandingEvent[] = [];
  let unavailable = false;

  try {
    events = await db.event.findMany({
      where: {
        visibility: "public",
        createdBy: { is: { ...activeOwnerWhere, role: "HOST" } },
        status: { in: ["PUBLISHED", "ATTENDANCE_OPEN", "ONGOING"] },
        ...(category ? { category } : {}),
        OR: [
          { date: { gte: new Date() } },
          { status: { in: ["ATTENDANCE_OPEN", "ONGOING"] } },
        ],
      },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        date: true,
        startTime: true,
        location: true,
        city: true,
        neighborhood: true,
        status: true,
        category: true,
        heroImage: true,
      },
      orderBy: [{ date: "asc" }, { createdAt: "desc" }],
      take: 24,
    });
  } catch (error) {
    console.error("Homepage public-event lookup failed", error);
    unavailable = true;
  }

  return <EventsGrid events={events} unavailable={unavailable} isSignedIn={isSignedIn} selectedCategory={category} />;
}

export default async function LandingPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const [{ category: rawCategory }, user] = await Promise.all([searchParams, getCurrentUser()]);
  const category = EVENT_CATEGORY_VALUES.includes(rawCategory as EventCategory) ? rawCategory as EventCategory : null;

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <SiteHeader landing />

      <main id="main-content" className="flex-1">
        <section className="border-b border-line bg-surface">
          <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:py-20 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-end lg:gap-16 lg:px-8 lg:py-24">
            <div className="max-w-3xl">
              <p className="text-sm font-semibold uppercase tracking-[0.16em] text-brand">
                Aitbaar events
              </p>
              <h1 className="mt-4 text-4xl font-bold leading-tight tracking-tight text-ink sm:text-5xl lg:text-6xl">
                Find your people. Make it an experience.
              </h1>
              <p className="mt-5 max-w-2xl text-lg leading-8 text-muted">
                Discover upcoming meetups, workshops, and gatherings from communities that bring people together.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href="#upcoming-events"
                  className="inline-flex min-h-12 items-center justify-center rounded-lg bg-brand px-6 font-semibold text-white transition-colors hover:bg-brand/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                >
                  Explore events
                </Link>
                <Link
                  href={user ? "/organizer/events/new" : "/auth/register"}
                  className="inline-flex min-h-12 items-center justify-center rounded-lg border border-line bg-white px-6 font-semibold text-ink transition-colors hover:bg-white/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                >
                  Host an event
                </Link>
              </div>
            </div>

            <div className="border-l-2 border-brand/30 pl-5 lg:mb-2">
              <p className="text-sm font-semibold text-ink">More than a listing</p>
              <p className="mt-2 text-sm leading-6 text-muted">
                Join in, keep track of your attendance, and earn verifiable certificates for the events you attend.
              </p>
            </div>
          </div>
        </section>

        <section id="upcoming-events" className="scroll-mt-24 py-14 sm:py-16">
          <div className="mx-auto max-w-7xl px-4 lg:px-8">
            <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.14em] text-brand">Make a plan</p>
                <h2 className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                  Upcoming events
                </h2>
              </div>
              <p className="max-w-xl text-sm leading-6 text-muted">
                Explore public events wherever they’re happening. Event listings don’t require location coordinates.
              </p>
            </div>
            <form action="/" method="get" className="mb-6 flex flex-wrap items-end gap-3" aria-label="Filter events by category">
              <Field label="Category" htmlFor="event-category-filter">
                <Select id="event-category-filter" name="category" defaultValue={category ?? "ALL"}>
                  <option value="ALL">All categories</option>
                  {EVENT_CATEGORY_OPTIONS.map(([value]) => (
                    <option key={value} value={value}>{EVENT_CATEGORY_LABEL[value]}</option>
                  ))}
                </Select>
              </Field>
              <Button type="submit" variant="secondary">Apply filter</Button>
            </form>
            <Suspense fallback={<EventsGridSkeleton />}>
              <EventsFeed isSignedIn={Boolean(user)} category={category} />
            </Suspense>
          </div>
        </section>

        <section id="how-it-works" className="scroll-mt-24 border-y border-line bg-surface py-14 sm:py-16">
          <div className="mx-auto max-w-7xl px-4 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-[0.14em] text-brand">From joining to proof</p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">A clear path through every event</h2>
              <p className="mt-3 text-sm leading-6 text-muted">Aitbaar connects event registration, verified attendance, and certificates in one place.</p>
            </div>
            <ol className="mt-8 grid gap-7 sm:grid-cols-3 sm:gap-8">
              <li>
                <p className="text-xs font-semibold uppercase tracking-wide text-brand">01 · Discover</p>
                <h3 className="mt-2 font-semibold text-ink">Choose an event</h3>
                <p className="mt-1.5 text-sm leading-6 text-muted">Find a public event and follow its registration details.</p>
              </li>
              <li>
                <p className="text-xs font-semibold uppercase tracking-wide text-brand">02 · Attend</p>
                <h3 className="mt-2 font-semibold text-ink">Check in when you arrive</h3>
                <p className="mt-1.5 text-sm leading-6 text-muted">Your attendance is recorded for the event and the day you attend.</p>
              </li>
              <li>
                <p className="text-xs font-semibold uppercase tracking-wide text-brand">03 · Keep your record</p>
                <h3 className="mt-2 font-semibold text-ink">Access eligible certificates</h3>
                <p className="mt-1.5 text-sm leading-6 text-muted">If the organizer offers certificates, find yours in the participant portal.</p>
              </li>
            </ol>
          </div>
        </section>

        <section id="verification" className="scroll-mt-24 py-14 sm:py-16">
          <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 sm:flex-row sm:items-center sm:justify-between lg:px-8">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-[0.14em] text-brand">Trust, made checkable</p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">Certificates others can verify</h2>
              <p className="mt-3 text-sm leading-6 text-muted">Enter a certificate ID or scan its QR code to check its authenticity against Aitbaar’s certificate records.</p>
            </div>
            <Link href="/verify" className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg border border-line bg-white px-4 font-semibold text-ink transition-colors hover:bg-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
              Verify a certificate
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter variant="full" />
    </div>
  );
}
