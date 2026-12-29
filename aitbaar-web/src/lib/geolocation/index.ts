import { cookies } from "next/headers";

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
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

/** Persist the location preferences collected during onboarding. */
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
