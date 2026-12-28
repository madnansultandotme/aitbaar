import { db } from "@/lib/db/client";
import { Prisma } from "@/generated/prisma/client";

/**
 * Sync the PostGIS geolocation field when latitude/longitude are updated.
 * Call this after any event create/update that modifies coordinates.
 */
export async function syncEventGeolocation(eventId: string) {
  await db.$executeRaw`
    UPDATE "Event"
    SET "geolocation" = ST_SetSRID(ST_MakePoint("longitude", "latitude"), 4326)::geography
    WHERE "id" = ${eventId}
      AND "latitude" IS NOT NULL
      AND "longitude" IS NOT NULL
  `;
}

/**
 * Helper to create an event with automatic geolocation sync.
 */
export async function createEventWithLocation(data: Prisma.EventCreateInput) {
  const event = await db.event.create({ data });

  if (event.latitude && event.longitude) {
    await syncEventGeolocation(event.id);
  }

  return event;
}

/**
 * Helper to update an event with automatic geolocation sync.
 */
export async function updateEventWithLocation(eventId: string, data: Prisma.EventUpdateInput) {
  const event = await db.event.update({
    where: { id: eventId },
    data,
  });

  // Sync if coordinates changed
  if (data.latitude !== undefined || data.longitude !== undefined) {
    await syncEventGeolocation(eventId);
  }

  return event;
}
