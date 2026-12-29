CREATE TYPE "EventCategory" AS ENUM (
  'TECHNOLOGY',
  'BUSINESS',
  'EDUCATION',
  'ARTS_CULTURE',
  'COMMUNITY',
  'HEALTH_WELLNESS',
  'SCIENCE',
  'CAREER',
  'SOCIAL_IMPACT',
  'OTHER'
);

ALTER TYPE "EventStatus" ADD VALUE 'CANCELLED';

ALTER TABLE "Event"
  ADD COLUMN "category" "EventCategory" NOT NULL DEFAULT 'OTHER',
  ADD COLUMN "completedAt" TIMESTAMP(3),
  ADD COLUMN "cancelledAt" TIMESTAMP(3);

ALTER TABLE "Registration"
  ADD COLUMN "attendanceEligibleAt" TIMESTAMP(3);

CREATE INDEX "Event_category_visibility_status_date_idx"
  ON "Event"("category", "visibility", "status", "date");

CREATE INDEX "Registration_eventId_attendanceEligibleAt_idx"
  ON "Registration"("eventId", "attendanceEligibleAt");
