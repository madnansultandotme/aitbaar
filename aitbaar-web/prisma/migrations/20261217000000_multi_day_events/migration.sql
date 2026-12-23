-- Multi-day events.
--
-- Hand-written (not generated) because it changes unique constraints on tables that already hold rows.
-- Every existing event becomes a one-day event, and its attendance and certificates are attached to
-- that day, so nothing is lost and the old behaviour is preserved exactly.

-- ─── 1. New enum and Event columns ───
CREATE TYPE "CheckInMode" AS ENUM ('EVENT_LINK', 'DAY_LINKS');

ALTER TABLE "Event"
  ADD COLUMN "checkInMode" "CheckInMode" NOT NULL DEFAULT 'EVENT_LINK',
  ADD COLUMN "completionEnabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "completionTemplateId" TEXT,
  ADD COLUMN "completionMinDays" INTEGER;

CREATE INDEX "Event_completionTemplateId_idx" ON "Event"("completionTemplateId");

ALTER TABLE "Event"
  ADD CONSTRAINT "Event_completionTemplateId_fkey"
  FOREIGN KEY ("completionTemplateId") REFERENCES "CertificateTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ─── 2. EventDay ───
CREATE TABLE "EventDay" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "dayNumber" INTEGER NOT NULL,
    "date" DATE NOT NULL,
    "label" TEXT,
    "startTime" TEXT,
    "endTime" TEXT,
    "attendanceStatus" "AttendanceState" NOT NULL DEFAULT 'CLOSED',
    "attendanceToken" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EventDay_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "EventDay_attendanceToken_key" ON "EventDay"("attendanceToken");
CREATE UNIQUE INDEX "EventDay_eventId_dayNumber_key" ON "EventDay"("eventId", "dayNumber");
CREATE INDEX "EventDay_eventId_idx" ON "EventDay"("eventId");

ALTER TABLE "EventDay"
  ADD CONSTRAINT "EventDay_eventId_fkey"
  FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- One day for every existing event, carrying over its date, times and check-in state.
INSERT INTO "EventDay" ("id", "eventId", "dayNumber", "date", "startTime", "endTime", "attendanceStatus", "createdAt", "updatedAt")
SELECT
  'd' || substr(md5(random()::text || clock_timestamp()::text || e."id"), 1, 24),
  e."id", 1, e."date"::date, e."startTime", e."endTime", e."attendanceStatus", now(), now()
FROM "Event" e;

-- ─── 3. Attendance: one record per participant per day ───
ALTER TABLE "Attendance" ADD COLUMN "dayId" TEXT;

UPDATE "Attendance" a
SET "dayId" = d."id"
FROM "EventDay" d
WHERE d."eventId" = a."eventId" AND d."dayNumber" = 1;

ALTER TABLE "Attendance" ALTER COLUMN "dayId" SET NOT NULL;

DROP INDEX "Attendance_eventId_participantId_key";
CREATE UNIQUE INDEX "Attendance_dayId_participantId_key" ON "Attendance"("dayId", "participantId");
CREATE INDEX "Attendance_dayId_idx" ON "Attendance"("dayId");

ALTER TABLE "Attendance"
  ADD CONSTRAINT "Attendance_dayId_fkey"
  FOREIGN KEY ("dayId") REFERENCES "EventDay"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ─── 4. Certificate: day and completion certificates ───
ALTER TABLE "Certificate"
  ADD COLUMN "dayId" TEXT,
  ADD COLUMN "scope" TEXT,
  ADD COLUMN "daysAttended" INTEGER,
  ADD COLUMN "totalDays" INTEGER;

-- Existing certificates were the single participation certificate: they become that event's day-1 certificate.
UPDATE "Certificate" c
SET "dayId" = d."id", "scope" = d."id"
FROM "EventDay" d
WHERE d."eventId" = c."eventId" AND d."dayNumber" = 1;

ALTER TABLE "Certificate" ALTER COLUMN "scope" SET NOT NULL;

DROP INDEX "Certificate_eventId_participantId_certificateType_key";
CREATE UNIQUE INDEX "Certificate_eventId_participantId_certificateType_scope_key"
  ON "Certificate"("eventId", "participantId", "certificateType", "scope");
CREATE INDEX "Certificate_dayId_idx" ON "Certificate"("dayId");

ALTER TABLE "Certificate"
  ADD CONSTRAINT "Certificate_dayId_fkey"
  FOREIGN KEY ("dayId") REFERENCES "EventDay"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
