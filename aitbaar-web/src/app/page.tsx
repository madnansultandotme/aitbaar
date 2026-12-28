import { headers } from "next/headers";
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth/authorization";
import { resolveLocationPreferences } from "@/lib/geolocation";
import { findNearbyEvents } from "@/lib/events/nearby";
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

interface PageProps {
  searchParams: { [key: string]: string | undefined };
}

async function EventsFeed({ searchParams }: { searchParams: PageProps["searchParams"] }) {
  const user = await getCurrentUser();
  const headersList = await headers();

  // Resolve location from URL params, user prefs, cookie, or IP geo
  const locationPrefs = await resolveLocationPreferences(
    searchParams,
    user
      ? {
          latitude: (user as any).latitude ?? undefined,
          longitude: (user as any).longitude ?? undefined,
          city: (user as any).city ?? undefined,
          neighborhood: (user as any).neighborhood ?? undefined,
          locationPrecision: ((user as any).locationPrecision as "exact" | "approximate" | "manual") ?? "approximate",
          radiusKm: (user as any).radiusKm ?? 15,
          interests: (user as any).interests ?? [],
          preferredDays: (user as any).preferredDays ?? [],
        }
      : null,
    headersList
  );

  const events = locationPrefs.latitude && locationPrefs.longitude
    ? await findNearbyEvents({
        latitude: locationPrefs.latitude,
        longitude: locationPrefs.longitude,
        radiusKm: locationPrefs.radiusKm || 15,
        sort: (searchParams.sort as "nearest" | "soonest" | "best_match") || "nearest",
        interests: locationPrefs.interests,
        limit: 24,
        includeRegistrationCount: true,
      })
    : [];

  return (
    <EventsGrid
      events={events}
      location={locationPrefs}
      currentRadius={locationPrefs.radiusKm || 15}
      currentSort={(searchParams.sort as "nearest" | "soonest" | "best_match") || "nearest"}
    />
  );
}

export default async function LandingPage({ searchParams }: PageProps) {
  const user = await getCurrentUser();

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
              <EventsFeed searchParams={searchParams} />
            </Suspense>
          </div>
        </section>

        {/* CTA section */}
        <section className="border-t border-line bg-white py-16">
          <div className="mx-auto max-w-4xl px-4 text-center">
            <h2 className="text-3xl font-bold text-ink">Ready to discover your next event?</h2>
            <p className="mt-3 text-lg text-muted">
              Join our community and never miss out on what's happening near you.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              {user ? (
                <a
                  href="/events"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-brand px-6 text-base font-semibold text-white shadow-sm transition-colors hover:bg-brand/90"
                >
                  Browse all events
                </a>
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
