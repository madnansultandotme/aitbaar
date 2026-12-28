"use client";

/**
 * Client-side API helpers for onboarding flow.
 */

interface NearbyEventParams {
  latitude: number;
  longitude: number;
  radiusKm?: number;
  limit?: number;
}

interface NearbyEvent {
  id: string;
  name: string;
  slug: string;
  date: Date;
  location: string | null;
  neighborhood: string | null;
  distanceKm: number;
  registrationCount?: number;
}

export async function fetchNearbyEvents(params: NearbyEventParams): Promise<NearbyEvent[]> {
  const queryParams = new URLSearchParams({
    lat: params.latitude.toString(),
    lng: params.longitude.toString(),
    radius: (params.radiusKm || 15).toString(),
    limit: (params.limit || 6).toString(),
  });

  const response = await fetch(`/api/events/nearby?${queryParams}`);
  
  if (!response.ok) {
    throw new Error("Failed to fetch nearby events");
  }

  const data = await response.json();
  
  // Parse date strings back to Date objects
  return data.events.map((event: any) => ({
    ...event,
    date: new Date(event.date),
  }));
}
