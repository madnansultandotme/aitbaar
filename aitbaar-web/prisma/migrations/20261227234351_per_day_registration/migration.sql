-- DropIndex
DROP INDEX "user_anonymizedAt_idx";

-- DropIndex
DROP INDEX "user_role_idx";

-- DropIndex
DROP INDEX "user_suspendedAt_idx";

-- AlterTable
ALTER TABLE "OrganizerProfile" ALTER COLUMN "verifiedAt" SET DATA TYPE TIMESTAMP(3);

-- CreateTable
CREATE TABLE "registration_day" (
    "id" TEXT NOT NULL,
    "registrationId" TEXT NOT NULL,
    "dayId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "registration_day_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "registration_day_registrationId_idx" ON "registration_day"("registrationId");

-- CreateIndex
CREATE INDEX "registration_day_dayId_idx" ON "registration_day"("dayId");

-- CreateIndex
CREATE UNIQUE INDEX "registration_day_registrationId_dayId_key" ON "registration_day"("registrationId", "dayId");

-- AddForeignKey
ALTER TABLE "registration_day" ADD CONSTRAINT "registration_day_registrationId_fkey" FOREIGN KEY ("registrationId") REFERENCES "Registration"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registration_day" ADD CONSTRAINT "registration_day_dayId_fkey" FOREIGN KEY ("dayId") REFERENCES "EventDay"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Data Migration: Populate RegistrationDay for all existing registrations
-- Each existing registration gets records for ALL days of that event (backward compatibility)
INSERT INTO "registration_day" ("id", "registrationId", "dayId", "createdAt")
SELECT 
  gen_random_uuid(),
  r.id,
  d.id,
  NOW()
FROM "Registration" r
JOIN "EventDay" d ON d."eventId" = r."eventId"
WHERE NOT EXISTS (
  SELECT 1 FROM "registration_day" rd WHERE rd."registrationId" = r.id
);
