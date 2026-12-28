import { NextRequest, NextResponse } from "next/server";
import { findNearbyEvents } from "@/lib/events/nearby";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const lat = searchParams.get("lat");
    const lng = searchParams.get("lng");
    const radius = searchParams.get("radius");
    const sort = searchParams.get("sort");
    const limit = searchParams.get("limit");

    if (!lat || !lng) {
      return NextResponse.json({ error: "Missing latitude or longitude" }, { status: 400 });
    }

    const latitude = parseFloat(lat);
    const longitude = parseFloat(lng);

    if (isNaN(latitude) || isNaN(longitude)) {
      return NextResponse.json({ error: "Invalid coordinates" }, { status: 400 });
    }

    const events = await findNearbyEvents({
      latitude,
      longitude,
      radiusKm: radius ? parseInt(radius, 10) : 15,
      sort: (sort as "nearest" | "soonest" | "best_match") || "nearest",
      limit: limit ? parseInt(limit, 10) : 20,
      includeRegistrationCount: true,
    });

    return NextResponse.json({ events });
  } catch (error) {
    console.error("Nearby events API error:", error);
    return NextResponse.json({ error: "Failed to fetch nearby events" }, { status: 500 });
  }
}
