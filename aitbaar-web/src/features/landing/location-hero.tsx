"use client";

import { useState } from "react";
import { Navigation, ChevronDown } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { saveLocationPreferences } from "@/features/onboarding/actions";

interface Props {
  user: { name: string; city?: string | null; latitude?: number | null } | null;
}

const RADIUS_OPTIONS = [5, 15, 30, 50];
const SORT_OPTIONS = [
  { value: "nearest", label: "Nearest first" },
  { value: "soonest", label: "Soonest" },
  { value: "best_match", label: "Best match" },
] as const;

export function LocationHero({ user }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [requestingLocation, setRequestingLocation] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const currentCity = searchParams.get("city") || user?.city || "your area";
  const currentRadius = parseInt(searchParams.get("radius") || "15", 10);
  const currentSort = (searchParams.get("sort") as "nearest" | "soonest" | "best_match") || "nearest";

  const requestLocation = () => {
    setRequestingLocation(true);
    setLocationError(null);

    if (!navigator.geolocation) {
      setLocationError("Location is unavailable in this browser. Use a secure connection or keep browsing with your current area.");
      setRequestingLocation(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude, longitude } = position.coords;

          await saveLocationPreferences({
            latitude,
            longitude,
            locationPrecision: "exact",
            radiusKm: currentRadius,
          });

          const params = new URLSearchParams(searchParams.toString());
          params.set("lat", latitude.toString());
          params.set("lng", longitude.toString());
          params.delete("city");
          router.push(`/?${params.toString()}`);
        } catch (error) {
          console.error("Could not apply the detected location", error);
          setLocationError("We found your location but couldn’t apply it. Please try again.");
        } finally {
          setRequestingLocation(false);
        }
      },
      (error) => {
        const message = error.code === error.PERMISSION_DENIED
          ? "Location access is blocked by your browser or site settings. Allow location for this site, or continue browsing with your current area."
          : error.code === error.POSITION_UNAVAILABLE
            ? "Your current location couldn’t be determined. You can keep browsing with your current area."
            : "Finding your location took too long. Please try again or continue browsing with your current area.";
        setLocationError(message);
        setRequestingLocation(false);
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 }
    );
  };

  const updateRadius = (radius: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("radius", radius.toString());
    router.push(`/?${params.toString()}`);
  };

  const updateSort = (sort: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("sort", sort);
    router.push(`/?${params.toString()}`);
  };

  return (
    <section className="border-b border-line bg-gradient-to-b from-brand/5 to-white">
      <div className="mx-auto max-w-7xl px-4 py-12">
        <div className="mb-8 text-center">
          <h1 className="text-4xl font-bold text-ink sm:text-5xl">
            Events happening in <span className="text-brand">{currentCity}</span>
          </h1>
          <p className="mt-3 text-lg text-muted">
            Discover meetups, workshops, and activities near you. Join, attend, and earn verifiable certificates.
          </p>
        </div>

        {/* Location controls */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            onClick={requestLocation}
            disabled={requestingLocation}
            aria-describedby={locationError ? "location-error" : undefined}
            className="flex items-center gap-2 rounded-lg border border-line bg-white px-4 py-2.5 text-sm font-medium text-ink shadow-sm transition-colors hover:bg-surface disabled:opacity-50"
          >
            <Navigation className={`size-4 ${requestingLocation ? "animate-pulse" : ""}`} />
            {requestingLocation ? "Getting location..." : "Use my location"}
          </button>

          {/* Radius selector */}
          <div className="relative">
            <select
              value={currentRadius}
              onChange={(e) => updateRadius(parseInt(e.target.value, 10))}
              className="appearance-none rounded-lg border border-line bg-white px-4 py-2.5 pr-10 text-sm font-medium text-ink shadow-sm transition-colors hover:bg-surface focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
            >
              {RADIUS_OPTIONS.map((r) => (
                <option key={r} value={r}>
                  Within {r} km
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          </div>

          {/* Sort selector */}
          <div className="relative">
            <select
              value={currentSort}
              onChange={(e) => updateSort(e.target.value)}
              className="appearance-none rounded-lg border border-line bg-white px-4 py-2.5 pr-10 text-sm font-medium text-ink shadow-sm transition-colors hover:bg-surface focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
            >
              {SORT_OPTIONS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          </div>
        </div>

        {locationError && (
          <p id="location-error" role="alert" className="mx-auto mt-4 max-w-2xl text-center text-sm text-red-700">
            {locationError}
          </p>
        )}

        {!user && (
          <p className="mt-6 text-center text-sm text-muted">
            <a href="/auth/register" className="font-semibold text-brand hover:underline">
              Sign up
            </a>{" "}
            to save your preferences and get personalized recommendations
          </p>
        )}
      </div>
    </section>
  );
}
