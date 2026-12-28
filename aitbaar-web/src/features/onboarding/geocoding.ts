/**
 * Geocoding utilities for onboarding location step.
 * Uses Nominatim (OpenStreetMap) as a free geocoding service.
 * For production, consider using a paid service like Google Maps, Mapbox, or Here.
 */

interface NominatimResult {
  lat: string;
  lon: string;
  display_name: string;
  address?: {
    city?: string;
    town?: string;
    village?: string;
    state?: string;
    country?: string;
    suburb?: string;
    neighbourhood?: string;
  };
}

/**
 * Reverse geocode coordinates to get city and neighborhood names.
 */
export async function reverseGeocode(
  latitude: number,
  longitude: number
): Promise<{ city?: string; neighborhood?: string } | null> {
  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1`,
      {
        headers: {
          "User-Agent": "Aitbaar/1.0", // Nominatim requires a User-Agent
        },
      }
    );

    if (!response.ok) return null;

    const data: NominatimResult = await response.json();
    const address = data.address;

    return {
      city: address?.city || address?.town || address?.village,
      neighborhood: address?.suburb || address?.neighbourhood,
    };
  } catch (error) {
    console.error("Reverse geocoding failed:", error);
    return null;
  }
}

/**
 * Search for cities by name.
 */
export async function searchCities(query: string): Promise<Array<{ city: string; lat: number; lng: number }>> {
  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=5&featuretype=city`,
      {
        headers: {
          "User-Agent": "Aitbaar/1.0",
        },
      }
    );

    if (!response.ok) return [];

    const data: NominatimResult[] = await response.json();

    return data
      .map((result) => ({
        city: result.display_name.split(",")[0],
        lat: parseFloat(result.lat),
        lng: parseFloat(result.lon),
      }))
      .filter((r) => r.city); // Remove results without city names
  } catch (error) {
    console.error("City search failed:", error);
    return [];
  }
}
