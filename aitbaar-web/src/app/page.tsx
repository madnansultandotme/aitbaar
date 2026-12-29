import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import {
  ArrowRight,
  Award,
  CalendarDays,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth/authorization";
import { db } from "@/lib/db/client";
import { activeOwnerWhere } from "@/lib/auth/account-state";
import { SiteHeader } from "@/components/site/site-header";
import { SiteFooter } from "@/components/site/site-footer";
import { EventsGrid, type LandingEvent } from "@/features/landing/events-grid";
import { EventsGridSkeleton } from "@/features/landing/events-grid-skeleton";
import { Button, Field, Select } from "@/components/ui";
import {
  HeroVisual,
  ImpactMetric,
  LifecycleShowcase,
  SectionReveal,
  StatusIndicator,
  VerificationSeal,
} from "@/components/visual";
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

interface CommunityImpactStats {
  publishedEvents: number;
  verifiedCheckIns: number;
  certificatesIssued: number;
  organizers: number;
}

async function fetchCommunityImpact(): Promise<CommunityImpactStats | null> {
  try {
    const [publishedEvents, verifiedCheckIns, certificatesIssued, organizers] = await Promise.all([
      db.event.count({
        where: {
          visibility: "public",
          status: { in: ["PUBLISHED", "ATTENDANCE_OPEN", "ONGOING", "COMPLETED"] },
          createdBy: { is: { ...activeOwnerWhere, role: "HOST" } },
        },
      }),
      db.attendance.count({ where: { status: "PRESENT" } }),
      db.certificate.count({ where: { status: "GENERATED" } }),
      db.user.count({ where: { ...activeOwnerWhere, role: "HOST" } }),
    ]);

    if (publishedEvents === 0 && verifiedCheckIns === 0 && certificatesIssued === 0) {
      return null;
    }

    return { publishedEvents, verifiedCheckIns, certificatesIssued, organizers };
  } catch (error) {
    console.error("Homepage impact stats lookup failed", error);
    return null;
  }
}

export default async function LandingPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const [{ category: rawCategory }, user, impact] = await Promise.all([
    searchParams,
    getCurrentUser(),
    fetchCommunityImpact(),
  ]);
  const category = EVENT_CATEGORY_VALUES.includes(rawCategory as EventCategory)
    ? (rawCategory as EventCategory)
    : null;

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <SiteHeader landing />

      <main id="main-content" className="flex-1">
        {/* 1. Art-directed Hero */}
        <section className="aitbaar-hero-wash border-b border-line">
          <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 sm:py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:gap-14 lg:px-8 lg:py-24">
            <div className="max-w-xl">
              <StatusIndicator tone="verified" label="Community event infrastructure" />
              <h1 className="mt-5 text-4xl font-bold leading-[1.08] tracking-tight text-ink sm:text-5xl lg:text-[3.35rem]">
                People gather.
                <br />
                Participation matters.
                <br />
                <span className="text-brand">Aitbaar makes it verifiable.</span>
              </h1>
              <p className="mt-5 max-w-lg text-base leading-7 text-muted sm:text-lg sm:leading-8">
                Discover meetups, workshops, and community gatherings with verified attendance and credentials anyone can trust.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href="#upcoming-events"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-brand px-6 text-sm font-semibold text-white transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-brand-hover active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                >
                  Explore events
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
                <Link
                  href={user ? "/organizer/events/new" : "/auth/register"}
                  className="inline-flex min-h-12 items-center justify-center rounded-lg border border-line bg-white px-6 text-sm font-semibold text-ink transition-[background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-brand/35 hover:bg-surface active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                >
                  Host an event
                </Link>
              </div>
              <p className="mt-6 text-xs leading-5 text-muted">
                Open registration, rotating QR check-in, and public certificate verification in one calm platform.
              </p>
            </div>

            <HeroVisual />
          </div>
        </section>

        {/* 2. Core Lifecycle Story */}
        <section id="how-it-works" className="scroll-mt-24 border-b border-line bg-white py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 lg:px-8">
            <SectionReveal>
              <div className="max-w-2xl">
                <p className="text-xs font-semibold tracking-[0.14em] text-brand uppercase">How Aitbaar works</p>
                <h2 className="mt-2.5 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                  One clear record from RSVP to verification
                </h2>
                <p className="mt-3 text-sm leading-6 text-muted sm:text-base">
                  Every stage builds on real attendance so certificates reflect genuine participation—not just sign-ups.
                </p>
              </div>
              <LifecycleShowcase className="mt-12" />
            </SectionReveal>
          </div>
        </section>

        {/* 3. Event Discovery */}
        <section id="upcoming-events" className="scroll-mt-24 bg-surface/60 py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 lg:px-8">
            <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-xs font-semibold tracking-[0.14em] text-brand uppercase">Upcoming gatherings</p>
                <h2 className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                  Explore public events
                </h2>
              </div>
              <form
                action="/#upcoming-events"
                method="get"
                className="flex flex-wrap items-end gap-2.5"
                aria-label="Filter events by category"
              >
                <Field label="Category" htmlFor="event-category-filter">
                  <Select id="event-category-filter" name="category" defaultValue={category ?? "ALL"}>
                    <option value="ALL">All categories</option>
                    {EVENT_CATEGORY_OPTIONS.map(([value]) => (
                      <option key={value} value={value}>
                        {EVENT_CATEGORY_LABEL[value]}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Button type="submit" variant="secondary">Apply filter</Button>
              </form>
            </div>
            <Suspense fallback={<EventsGridSkeleton />}>
              <EventsFeed isSignedIn={Boolean(user)} category={category} />
            </Suspense>
          </div>
        </section>

        {/* 4. Community Impact (Real DB numbers only — hidden if unavailable) */}
        {impact && (
          <section id="community-impact" className="scroll-mt-24 border-y border-line bg-white py-16 sm:py-20">
            <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:px-8">
              <SectionReveal>
                <figure className="overflow-hidden rounded-2xl border border-line bg-surface p-2 aitbaar-card-shadow">
                  <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl">
                    <Image
                      src="/images/community-impact.jpg"
                      alt="Workshop notebooks, emerald event lanyard, and a cream credential envelope with a muted gold seal on a sunlit table"
                      fill
                      sizes="(max-width: 1024px) 100vw, 46vw"
                      className="object-cover"
                    />
                  </div>
                </figure>
              </SectionReveal>

              <SectionReveal delayMs={80}>
                <p className="text-xs font-semibold tracking-[0.14em] text-brand uppercase">Community impact</p>
                <h2 className="mt-2.5 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                  Built for real rooms and lasting records
                </h2>
                <p className="mt-3 max-w-xl text-sm leading-6 text-muted sm:text-base">
                  Every number below comes directly from live events, verified check-ins, and issued certificates on Aitbaar.
                </p>

                <div className="mt-8 grid grid-cols-2 gap-4">
                  <ImpactMetric
                    label="Published events"
                    value={impact.publishedEvents}
                    icon={<CalendarDays />}
                    animate
                  />
                  <ImpactMetric
                    label="Verified check-ins"
                    value={impact.verifiedCheckIns}
                    icon={<UserCheck />}
                    animate
                  />
                  <ImpactMetric
                    label="Valid certificates"
                    value={impact.certificatesIssued}
                    icon={<Award />}
                    animate
                  />
                  <ImpactMetric
                    label="Active organizers"
                    value={impact.organizers}
                    icon={<Users />}
                    animate
                  />
                </div>

                <div className="mt-7 flex flex-wrap items-center gap-4 text-sm font-semibold">
                  <Link href="/leaderboard" className="inline-flex items-center gap-1.5 text-brand hover:underline">
                    View community leaderboard
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </div>
              </SectionReveal>
            </div>
          </section>
        )}

        {/* 5. Trust & Verification Showcase */}
        <section id="verification" className="scroll-mt-24 bg-surface/60 py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 lg:px-8">
            <SectionReveal>
              <div className="grid items-center gap-8 rounded-2xl border border-line bg-white p-7 aitbaar-card-shadow sm:p-10 lg:grid-cols-[auto_minmax(0,1fr)_auto]">
                <VerificationSeal state="verified" size="lg" />
                <div className="max-w-2xl">
                  <p className="text-xs font-semibold tracking-[0.14em] text-brand uppercase">Trust, made checkable</p>
                  <h2 className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                    Verify any credential in seconds
                  </h2>
                  <p className="mt-2.5 text-sm leading-6 text-muted sm:text-base">
                    Employers, universities, and communities can check a certificate ID or scan its QR code directly against Aitbaar’s ledger—no account required.
                  </p>
                </div>
                <div className="flex flex-wrap gap-3 lg:flex-col lg:items-stretch">
                  <Link
                    href="/verify"
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-brand px-5 text-sm font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-brand-hover active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                  >
                    <ShieldCheck className="size-4" aria-hidden="true" />
                    Verify a certificate
                  </Link>
                  <Link
                    href="/leaderboard"
                    className="inline-flex min-h-12 items-center justify-center rounded-lg border border-line bg-white px-5 text-sm font-semibold text-ink transition-colors hover:bg-surface"
                  >
                    Explore recognition
                  </Link>
                </div>
              </div>
            </SectionReveal>
          </div>
        </section>

        {/* 6. Calm Organizer CTA */}
        <section className="border-t border-brand-border/50 bg-brand py-16 text-white sm:py-20">
          <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 sm:flex-row sm:items-center sm:justify-between lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-[0.14em] text-white/75 uppercase">For organizers</p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
                Host gatherings people remember—and can prove
              </h2>
              <p className="mt-2.5 text-sm leading-6 text-white/80 sm:text-base">
                Create your event, check guests in smoothly (even offline with the Android companion app), and let eligible attendees claim verifiable certificates.
              </p>
            </div>
            <Link
              href={user ? "/organizer/events/new" : "/auth/register"}
              className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-lg bg-white px-6 text-sm font-semibold text-brand transition-[background-color,transform] duration-150 hover:bg-brand-soft active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {user ? "Create an event" : "Get started free"}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter variant="full" />
    </div>
  );
}
