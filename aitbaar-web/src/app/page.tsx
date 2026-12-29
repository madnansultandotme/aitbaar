import Link from "next/link";
import { headers } from "next/headers";
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth/authorization";
import { resolveLocationPreferences } from "@/lib/geolocation";
import { findNearbyEvents, type NearbyEvent } from "@/lib/events/nearby";
import { SiteHeader } from "@/components/site/site-header";
import { SiteFooter } from "@/components/site/site-footer";
import { LocationHero } from "@/features/landing/location-hero";
import { EventsGrid } from "@/features/landing/events-grid";
import { EventsGridSkeleton } from "@/features/landing/events-grid-skeleton";

function LocationHeroSkeleton() {
  return (
    <section className="border-b border-line bg-gradient-to-b from-brand/5 to-white">
      <div className="mx-auto max-w-7xl px-4 py-12">
        <div className="mb-8 text-center">
          <div className="mx-auto h-12 w-96 animate-pulse rounded bg-line" />
          <div className="mx-auto mt-3 h-6 w-[500px] animate-pulse rounded bg-line" />
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <div className="h-10 w-48 animate-pulse rounded-lg bg-line" />
          <div className="h-10 w-32 animate-pulse rounded-lg bg-line" />
          <div className="h-10 w-32 animate-pulse rounded-lg bg-line" />
        </div>
      </div>
    </section>
  );
}

export const metadata = {
  title: "Discover Events Near You | Aitbaar",
  description:
    "Find meetups, workshops, and activities happening near you. Join events, track attendance, and earn verifiable certificates.",
};

type SearchParams = Record<string, string | string[] | undefined>;

interface PageProps {
  searchParams: Promise<SearchParams>;
}

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function parseRadius(value: string | undefined): number {
  const radius = Number(value);
  return [5, 15, 30, 50].includes(radius) ? radius : 15;
}

function parseSort(value: string | undefined): "nearest" | "soonest" | "best_match" {
  return value === "soonest" || value === "best_match" ? value : "nearest";
}

async function EventsFeed({
  searchParams,
  user,
}: {
  searchParams: SearchParams;
  user: Awaited<ReturnType<typeof getCurrentUser>>;
}) {
  const headersList = await headers();

  // Resolve location from URL params, user prefs, cookie, or IP geo
  const normalizedSearchParams = Object.fromEntries(
    Object.entries(searchParams).map(([key, value]) => [key, firstParam(value)])
  );
  const locationPrefs = await resolveLocationPreferences(
    {
      ...normalizedSearchParams,
      radius: String(parseRadius(firstParam(searchParams.radius))),
      sort: parseSort(firstParam(searchParams.sort)),
    },
    user
      ? {
          latitude: user.latitude ?? undefined,
          longitude: user.longitude ?? undefined,
          city: user.city ?? undefined,
          neighborhood: user.neighborhood ?? undefined,
          locationPrecision:
            user.locationPrecision === "exact" || user.locationPrecision === "manual"
              ? user.locationPrecision
              : "approximate",
          radiusKm: user.radiusKm,
          interests: user.interests,
          preferredDays: user.preferredDays,
        }
      : null,
    headersList
  );

  let events: NearbyEvent[] = [];
  let eventsUnavailable = false;
  if (
    Number.isFinite(locationPrefs.latitude) &&
    Number.isFinite(locationPrefs.longitude) &&
    locationPrefs.latitude !== undefined &&
    locationPrefs.longitude !== undefined
  ) {
    try {
      events = await findNearbyEvents({
        latitude: locationPrefs.latitude,
        longitude: locationPrefs.longitude,
        radiusKm: parseRadius(String(locationPrefs.radiusKm ?? 15)),
        sort: parseSort(firstParam(searchParams.sort)),
        interests: locationPrefs.interests,
        limit: 24,
        includeRegistrationCount: true,
      });
    } catch (error) {
      console.error("Homepage nearby-event lookup failed", error);
      eventsUnavailable = true;
    }
  }

  return (
    <EventsGrid
      events={events}
      location={locationPrefs}
      currentRadius={parseRadius(String(locationPrefs.radiusKm ?? 15))}
      currentSort={parseSort(firstParam(searchParams.sort))}
      unavailable={eventsUnavailable}
    />
  );
}

export default async function LandingPage({ searchParams }: PageProps) {
  const [user, resolvedSearchParams] = await Promise.all([getCurrentUser(), searchParams]);

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <SiteHeader landing />

      <main id="main-content" className="flex-1">
        {/* Location-aware hero */}
        <Suspense fallback={<LocationHeroSkeleton />}>
          <LocationHero user={user} />
        </Suspense>

        {/* Events feed with SSR, suspense for streaming */}
        <section className="border-t border-line bg-surface py-12">
          <div className="mx-auto max-w-7xl px-4">
            <Suspense fallback={<EventsGridSkeleton />}>
              <EventsFeed searchParams={resolvedSearchParams} user={user} />
            </Suspense>
          </div>
        </section>

        {/* CTA section */}
        <section className="border-t border-line bg-white py-16">
          <div className="mx-auto max-w-4xl px-4 text-center">
            <h2 className="text-3xl font-bold text-ink">Ready to discover your next event?</h2>
            <p className="mt-3 text-lg text-muted">
              Join our community and never miss out on what&apos;s happening near you.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              {user ? (
                <Link
                  href="/events"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-brand px-6 text-base font-semibold text-white shadow-sm transition-colors hover:bg-brand/90"
                >
                  Browse all events
                </Link>
              ) : (
                <>
                  <a
                    href="/auth/register"
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-brand px-6 text-base font-semibold text-white shadow-sm transition-colors hover:bg-brand/90"
                  >
                    Sign up free
                  </a>
                  <a
                    href="/auth/login"
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-line bg-white px-6 text-base font-semibold text-ink transition-colors hover:bg-surface"
                  >
                    Sign in
                  </a>
                </>
              )}
            </div>
          </div>
        </section>
      </main>

      <SiteFooter variant="full" />
    </div>
  );
}
