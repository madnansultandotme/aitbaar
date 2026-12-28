-- Enable PostGIS extension (idempotent)
CREATE EXTENSION IF NOT EXISTS postgis;

-- Add location fields to Event table
ALTER TABLE "Event" ADD COLUMN IF NOT EXISTS "visibility" TEXT NOT NULL DEFAULT 'public';
ALTER TABLE "Event" ADD COLUMN IF NOT EXISTS "city" TEXT;
ALTER TABLE "Event" ADD COLUMN IF NOT EXISTS "neighborhood" TEXT;
ALTER TABLE "Event" ADD COLUMN IF NOT EXISTS "latitude" DOUBLE PRECISION;
ALTER TABLE "Event" ADD COLUMN IF NOT EXISTS "longitude" DOUBLE PRECISION;
ALTER TABLE "Event" ADD COLUMN IF NOT EXISTS "geolocation" geography(Point, 4326);

-- Add location preference fields to User table
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "latitude" DOUBLE PRECISION;
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "longitude" DOUBLE PRECISION;
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "city" TEXT;
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "neighborhood" TEXT;
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "locationPrecision" TEXT NOT NULL DEFAULT 'approximate';
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "radiusKm" INTEGER NOT NULL DEFAULT 15;
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "interests" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "preferredDays" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- Backfill Event.geolocation from existing latitude/longitude
UPDATE "Event" 
SET "geolocation" = ST_SetSRID(ST_MakePoint("longitude", "latitude"), 4326)::geography
WHERE "latitude" IS NOT NULL 
  AND "longitude" IS NOT NULL 
  AND "geolocation" IS NULL;

-- Create GIST index on Event.geolocation for spatial queries
CREATE INDEX IF NOT EXISTS "Event_geolocation_idx" ON "Event" USING GIST ("geolocation");

-- Create composite index for public event discovery queries
CREATE INDEX IF NOT EXISTS "Event_visibility_status_date_idx" ON "Event"("visibility", "status", "date");
