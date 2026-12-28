"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db/client";
import { getCurrentUser } from "@/lib/auth/authorization";
import { dashboardPathFor } from "@/lib/auth/paths";
import { setLocationPrefsCookie } from "@/lib/geolocation";

interface OnboardingData {
  latitude: number;
  longitude: number;
  city?: string;
  neighborhood?: string;
  locationPrecision: "exact" | "approximate" | "manual";
  radiusKm: number;
  interests: string[];
  preferredDays: string[];
  intent: "ATTEND_EVENTS" | "HOST_EVENTS" | "BOTH";
}

export async function completeOnboarding(data: OnboardingData) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Not authenticated" };
    }

    // Update user with location preferences and onboarding intent
    await db.user.update({
      where: { id: user.id },
      data: {
        latitude: data.latitude,
        longitude: data.longitude,
        city: data.city,
        neighborhood: data.neighborhood,
        locationPrecision: data.locationPrecision,
        radiusKm: data.radiusKm,
        interests: data.interests,
        preferredDays: data.preferredDays,
        onboardingIntent: data.intent,
      },
    });

    // Also set guest cookie for consistency
    await setLocationPrefsCookie({
      latitude: data.latitude,
      longitude: data.longitude,
      city: data.city,
      neighborhood: data.neighborhood,
      locationPrecision: data.locationPrecision,
      radiusKm: data.radiusKm,
      interests: data.interests,
      preferredDays: data.preferredDays,
    });

    revalidatePath("/");
    revalidatePath(dashboardPathFor(user.role));

    return {
      success: true,
      redirectTo: data.intent === "ATTEND_EVENTS" ? "/" : dashboardPathFor(user.role),
    };
  } catch (error) {
    console.error("Onboarding error:", error);
    return { success: false, error: "Failed to save preferences" };
  }
}

export async function saveLocationPreferences(prefs: {
  latitude: number;
  longitude: number;
  city?: string;
  neighborhood?: string;
  locationPrecision: "exact" | "approximate" | "manual";
  radiusKm?: number;
}) {
  try {
    await setLocationPrefsCookie(prefs);
    revalidatePath("/");
    return { success: true };
  } catch (error) {
    return { success: false, error: "Failed to save location" };
  }
}
