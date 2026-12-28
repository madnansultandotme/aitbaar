"use client";

import { useState } from "react";
import { MapPin, Loader2, Navigation, Search, AlertCircle } from "lucide-react";
import { reverseGeocode, searchCities } from "../geocoding";

interface Props {
  onConfirm: (location: {
    latitude: number;
    longitude: number;
    city?: string;
    neighborhood?: string;
    precision: "exact" | "approximate" | "manual";
  }) => void;
  userName: string;
}

type LocationMode = "prompt" | "manual" | "loading" | "denied";

export function LocationStep({ onConfirm, userName }: Props) {
  const [mode, setMode] = useState<LocationMode>("prompt");
  const [error, setError] = useState<string | null>(null);
  const [manualInput, setManualInput] = useState("");
  const [searchResults, setSearchResults] = useState<Array<{ city: string; lat: number; lng: number }>>([]);
  const [searching, setSearching] = useState(false);

  const requestBrowserLocation = () => {
    setMode("loading");
    setError(null);

    if (!navigator.geolocation) {
      setError("Your browser doesn't support location access");
      setMode("denied");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        
        // Reverse geocode to get city/neighborhood
        try {
          const place = await reverseGeocode(latitude, longitude);
          onConfirm({
            latitude,
            longitude,
            city: place?.city,
            neighborhood: place?.neighborhood,
            precision: "exact",
          });
        } catch {
          // Proceed without place names if geocoding fails
          onConfirm({
            latitude,
            longitude,
            precision: "exact",
          });
        }
      },
      (err) => {
        console.error("Geolocation error:", err);
        if (err.code === err.PERMISSION_DENIED) {
          setError("Location access denied. Try searching for your city instead.");
        } else if (err.code === err.TIMEOUT) {
          setError("Location request timed out. Try again or search manually.");
        } else {
          setError("Couldn't get your location. Try searching for your city.");
        }
        setMode("denied");
      },
      { timeout: 10000, enableHighAccuracy: false }
    );
  };

  const handleManualSearch = async () => {
    if (!manualInput.trim()) return;
    
    setSearching(true);
    setError(null);
    
    try {
      const results = await searchCities(manualInput);
      setSearchResults(results);
      
      if (results.length === 0) {
        setError("No cities found. Try a different search.");
      }
    } catch (err) {
      setError("Search failed. Please try again.");
    } finally {
      setSearching(false);
    }
  };

  const handleCitySelect = (result: { city: string; lat: number; lng: number }) => {
    onConfirm({
      latitude: result.lat,
      longitude: result.lng,
      city: result.city,
      precision: "manual",
    });
  };

  if (mode === "loading") {
    return (
      <div className="flex flex-col items-center justify-center space-y-6 py-12 text-center">
        <div className="flex size-16 items-center justify-center rounded-full bg-brand/10">
          <Loader2 className="size-8 animate-spin text-brand" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-ink">Getting your location...</h2>
          <p className="mt-2 text-sm text-muted">This should only take a moment</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="rounded-2xl border border-line bg-white p-8 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex size-12 items-center justify-center rounded-full bg-brand text-white">
            <MapPin className="size-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-ink">Welcome, {userName}!</h1>
            <p className="text-sm text-muted">Choose your location to discover nearby events</p>
          </div>
        </div>

        {error && (
          <div className="mb-6 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            <AlertCircle className="size-4 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        {mode === "prompt" && (
          <div className="space-y-4">
            <div className="rounded-xl border border-brand/20 bg-brand/5 p-6">
              <h3 className="mb-2 font-semibold text-ink">Why we need your location</h3>
              <ul className="space-y-2 text-sm text-muted">
                <li className="flex items-start gap-2">
                  <span className="mt-0.5 text-brand">•</span>
                  <span>See meetups and activities happening near you right now</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-0.5 text-brand">•</span>
                  <span>Get accurate distance estimates to each event</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-0.5 text-brand">•</span>
                  <span>Discover events in your neighborhood before they fill up</span>
                </li>
              </ul>
            </div>

            <button
              onClick={requestBrowserLocation}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand px-6 py-3.5 font-semibold text-white transition-colors hover:bg-brand/90"
            >
              <Navigation className="size-5" />
              Use my current location
            </button>

            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-line" />
              <span className="text-xs text-muted">OR</span>
              <div className="h-px flex-1 bg-line" />
            </div>

            <button
              onClick={() => setMode("manual")}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-line bg-white px-6 py-3.5 font-semibold text-ink transition-colors hover:bg-surface"
            >
              <Search className="size-5" />
              Search for my city
            </button>
          </div>
        )}

        {(mode === "denied" || mode === "manual") && (
          <div className="space-y-4">
            <div className="rounded-lg border border-line bg-surface/50 p-4">
              <p className="text-sm text-ink">
                <strong>Search for your city</strong> to continue. We'll show you events happening in your area.
              </p>
            </div>
            <div>
              <label htmlFor="city-search" className="mb-2 block text-sm font-medium text-ink">
                Search for your city
              </label>
              <div className="flex gap-2">
                <input
                  id="city-search"
                  type="text"
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleManualSearch()}
                  placeholder="e.g., Karachi, Lahore, Dubai"
                  className="flex-1 rounded-lg border border-line px-4 py-2.5 text-ink placeholder:text-muted focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                />
                <button
                  onClick={handleManualSearch}
                  disabled={searching || !manualInput.trim()}
                  className="flex items-center gap-2 rounded-lg bg-brand px-6 py-2.5 font-semibold text-white transition-colors hover:bg-brand/90 disabled:opacity-50"
                >
                  {searching ? <Loader2 className="size-5 animate-spin" /> : <Search className="size-5" />}
                </button>
              </div>
            </div>

            {searchResults.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-medium text-ink">Select your city:</p>
                <div className="space-y-2">
                  {searchResults.map((result, i) => (
                    <button
                      key={i}
                      onClick={() => handleCitySelect(result)}
                      className="flex w-full items-center gap-3 rounded-lg border border-line bg-white px-4 py-3 text-left transition-colors hover:border-brand hover:bg-brand/5"
                    >
                      <MapPin className="size-5 text-brand" />
                      <span className="font-medium text-ink">{result.city}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
