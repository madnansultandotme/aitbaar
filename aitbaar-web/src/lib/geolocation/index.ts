import { cookies } from "next/headers";
import type { RequestCookies } from "next/dist/compiled/@edge-runtime/cookies";

export interface LocationPreferences {
  latitude?: number;
  longitude?: number;
  city?: string;
  neighborhood?: string;
  locationPrecision?: "exact" | "approximate" | "manual";
  radiusKm?: number;
  interests?: string[];
  preferredDays?: string[];
}

const COOKIE_NAME = "user_location_prefs";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 year

/**
 * Parse location preferences from an HTTP-only cookie.
 */
export async function getLocationPrefsFromCookie(cookieStore?: RequestCookies): Promise<LocationPreferences | null> {
  const store = cookieStore ?? (await cookies());
  const cookie = store.get(COOKIE_NAME);
  if (!cookie?.value) return null;

  try {
    return JSON.parse(cookie.value);
  } catch {
    return null;
  }
}

/**
 * Save location preferences to an HTTP-only cookie (server action or route handler).
 */
export async function setLocationPrefsCookie(prefs: LocationPreferences) {
  const store = await cookies();
  store.set(COOKIE_NAME, JSON.stringify(prefs), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: COOKIE_MAX_AGE,
    path: "/",
  });
}

/**
 * Extract location from Vercel Edge request headers (IP geolocation).
 * Headers: x-vercel-ip-city, x-vercel-ip-latitude, x-vercel-ip-longitude
 */
export function getLocationFromHeaders(headers: Headers): LocationPreferences | null {
  const city = headers.get("x-vercel-ip-city");
  const lat = headers.get("x-vercel-ip-latitude");
  const lng = headers.get("x-vercel-ip-longitude");

  if (!city && !lat && !lng) return null;

  return {
    city: city || undefined,
    latitude: lat ? parseFloat(lat) : undefined,
    longitude: lng ? parseFloat(lng) : undefined,
    locationPrecision: "approximate",
  };
}

/**
 * Fallback to a default city/location when all detection methods fail.
 * Configure this for your primary market.
 */
export function getDefaultLocation(): LocationPreferences {
  return {
    city: process.env.DEFAULT_CITY || "Karachi",
    latitude: parseFloat(process.env.DEFAULT_LATITUDE || "24.8607"),
    longitude: parseFloat(process.env.DEFAULT_LONGITUDE || "67.0011"),
    locationPrecision: "manual",
    radiusKm: 15,
  };
}

/**
 * Resolve location preferences from multiple sources in priority order:
 * 1. URL search params (?lat=&lng=&city=&radius=)
 * 2. Saved user preferences (authenticated)
 * 3. Guest cookie
 * 4. Request headers (IP geo)
 * 5. Default location
 */
export async function resolveLocationPreferences(
  searchParams: URLSearchParams | Record<string, string | undefined>,
  userPrefs?: LocationPreferences | null,
  headers?: Headers
): Promise<LocationPreferences> {
  // Priority 1: URL search params
  const params = searchParams instanceof URLSearchParams ? Object.fromEntries(searchParams) : searchParams;
  if (params.lat && params.lng) {
    return {
      latitude: parseFloat(params.lat),
      longitude: parseFloat(params.lng),
      city: params.city,
      radiusKm: params.radius ? parseInt(params.radius, 10) : 15,
      locationPrecision: "exact",
    };
  }

  // Priority 2: Authenticated user preferences
  if (userPrefs?.latitude && userPrefs?.longitude) {
    return userPrefs;
  }

  // Priority 3: Guest cookie
  const cookiePrefs = await getLocationPrefsFromCookie();
  if (cookiePrefs?.latitude && cookiePrefs?.longitude) {
    return cookiePrefs;
  }

  // Priority 4: IP geolocation from request headers
  if (headers) {
    const ipLocation = getLocationFromHeaders(headers);
    if (ipLocation?.latitude && ipLocation?.longitude) {
      return { ...ipLocation, radiusKm: 15 };
    }
  }

  // Priority 5: Default location
  return getDefaultLocation();
}
