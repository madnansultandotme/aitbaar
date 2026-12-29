import { db } from "@/lib/db/client";
import { Prisma } from "@/generated/prisma/client";

export type NearbyEvent = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  date: Date;
  startTime: string | null;
  endTime: string | null;
  location: string | null;
  city: string | null;
  neighborhood: string | null;
  latitude: number | null;
  longitude: number | null;
  status: string;
  visibility: string;
  heroImage: string | null;
  expectedAttendees: number | null;
  distanceKm: number;
  registrationCount?: number;
};

export type SortMode = "nearest" | "soonest" | "best_match";

export interface NearbyEventsParams {
  latitude: number;
  longitude: number;
  radiusKm: number;
  sort?: SortMode;
  interests?: string[];
  limit?: number;
  includeRegistrationCount?: boolean;
}

/**
 * Find upcoming public events near a location using PostGIS spatial queries.
 * Returns events with distance in kilometers, sorted by the specified mode.
 */
export async function findNearbyEvents(params: NearbyEventsParams): Promise<NearbyEvent[]> {
  const {
    latitude,
    longitude,
    radiusKm,
    sort = "nearest",
    limit = 20,
    includeRegistrationCount = false,
  } = params;

  const now = new Date();
  const radiusMeters = radiusKm * 1000;

  if (
    !Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
    !Number.isFinite(longitude) || longitude < -180 || longitude > 180 ||
    !Number.isFinite(radiusKm) || radiusKm <= 0
  ) {
    return [];
  }

  // These fragments are fixed, whitelisted SQL; request values stay parameterized below.
  const orderByClause = sort === "soonest"
    ? Prisma.raw('"e"."date" ASC, distance_meters ASC')
    : Prisma.raw('distance_meters ASC, "e"."date" ASC');

  // Base query for nearby public events using ST_DWithin for efficient spatial filtering
  const baseQuery = Prisma.sql`
    SELECT 
      "e"."id",
      "e"."name",
      "e"."slug",
      "e"."description",
      "e"."date",
      "e"."startTime",
      "e"."endTime",
      "e"."location",
      "e"."city",
      "e"."neighborhood",
      "e"."latitude",
      "e"."longitude",
      "e"."status",
      "e"."visibility",
      "e"."heroImage",
      "e"."expectedAttendees",
      ST_Distance(
        "e"."geolocation",
        ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)::geography
      ) as distance_meters
      ${includeRegistrationCount ? Prisma.sql`, COUNT(DISTINCT "r"."id")::int as registration_count` : Prisma.empty}
    FROM "Event" "e"
    ${includeRegistrationCount ? Prisma.sql`LEFT JOIN "Registration" "r" ON "e"."id" = "r"."eventId" AND "r"."status" = 'GOING'` : Prisma.empty}
    WHERE "e"."visibility" = 'public'
      AND "e"."status" IN ('PUBLISHED', 'ATTENDANCE_OPEN', 'ONGOING')
      AND "e"."date" >= ${now}
      AND "e"."geolocation" IS NOT NULL
      AND ST_DWithin(
        "e"."geolocation",
        ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)::geography,
        ${radiusMeters}
      )
    ${includeRegistrationCount ? Prisma.sql`GROUP BY "e"."id"` : Prisma.empty}
  `;

  // Execute the query with dynamic ORDER BY
  const query = Prisma.sql`
    ${baseQuery}
    ORDER BY ${orderByClause}
    LIMIT ${limit}
  `;
  const results = await db.$queryRaw<
    Array<{
      id: string;
      name: string;
      slug: string;
      description: string | null;
      date: Date;
      startTime: string | null;
      endTime: string | null;
      location: string | null;
      city: string | null;
      neighborhood: string | null;
      latitude: number | null;
      longitude: number | null;
      status: string;
      visibility: string;
      heroImage: string | null;
      expectedAttendees: number | null;
      distance_meters: number;
      registration_count?: number;
    }>
  >(query);

  return results.map((row) => ({
    ...row,
    distanceKm: Math.round((row.distance_meters / 1000) * 10) / 10,
    ...(includeRegistrationCount && { registrationCount: row.registration_count ?? 0 }),
  }));
}

/**
 * Find events by city name (fuzzy match) for manual location search fallback.
 */
export async function findEventsByCity(city: string, limit = 20): Promise<NearbyEvent[]> {
  const now = new Date();

  const events = await db.event.findMany({
    where: {
      visibility: "public",
      status: { in: ["PUBLISHED", "ATTENDANCE_OPEN", "ONGOING"] },
      date: { gte: now },
      city: { contains: city, mode: "insensitive" },
    },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      date: true,
      startTime: true,
      endTime: true,
      location: true,
      city: true,
      neighborhood: true,
      latitude: true,
      longitude: true,
      status: true,
      visibility: true,
      heroImage: true,
      expectedAttendees: true,
    },
    orderBy: { date: "asc" },
    take: limit,
  });

  return events.map((e) => ({
    ...e,
    distanceKm: 0, // No distance calculation for city-based search
  }));
}
