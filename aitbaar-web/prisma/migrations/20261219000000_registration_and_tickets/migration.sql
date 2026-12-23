-- Luma-style registration: ticket types, guest status, registration form questions.
--
-- Additive only. Hand-ordered (not the raw generated script) so existing rows are backfilled before
-- Registration.ticketTypeId becomes NOT NULL: every existing event gets one "Standard" ticket type,
-- and every existing registration is attached to it as GOING / IMPORT, so current behaviour is unchanged.

-- ─── 1. Enums ───
CREATE TYPE "RegistrationStatus" AS ENUM ('GOING', 'PENDING', 'WAITLIST', 'NOT_GOING');
CREATE TYPE "NotGoingReason" AS ENUM ('DECLINED', 'CANCELLED');
CREATE TYPE "RegistrationSource" AS ENUM ('IMPORT', 'FORM');
CREATE TYPE "QuestionType" AS ENUM ('SHORT_TEXT', 'LONG_TEXT', 'SINGLE_CHOICE', 'MULTI_CHOICE', 'CHECKBOX', 'TERMS', 'WEBSITE', 'SOCIAL', 'NUMBER', 'DATE');

-- New audit values are added but not used in this migration (PostgreSQL 12+ allows this in a transaction).
ALTER TYPE "AuditAction" ADD VALUE 'REGISTRATION_SUBMITTED';
ALTER TYPE "AuditAction" ADD VALUE 'REGISTRATION_STATUS_CHANGED';
ALTER TYPE "AuditAction" ADD VALUE 'REGISTRATION_CANCELLED';
ALTER TYPE "AuditAction" ADD VALUE 'REGISTRATION_SETTINGS_UPDATED';
ALTER TYPE "AuditAction" ADD VALUE 'TICKET_TYPE_UPDATED';

-- ─── 2. Event registration settings ───
ALTER TABLE "Event"
  ADD COLUMN "allowGuestCancel" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "registrationCapacity" INTEGER,
  ADD COLUMN "registrationEnabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "registrationFields" JSONB,
  ADD COLUMN "waitlistEnabled" BOOLEAN NOT NULL DEFAULT false;

-- ─── 3. Ticket types ───
CREATE TABLE "TicketType" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "capacity" INTEGER,
    "salesStartAt" TIMESTAMP(3),
    "salesEndAt" TIMESTAMP(3),
    "requireApproval" BOOLEAN NOT NULL DEFAULT false,
    "hiddenAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TicketType_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "TicketType_eventId_idx" ON "TicketType"("eventId");

ALTER TABLE "TicketType"
  ADD CONSTRAINT "TicketType_eventId_fkey"
  FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- One "Standard" ticket for every existing event.
INSERT INTO "TicketType" ("id", "eventId", "position", "name", "createdAt", "updatedAt")
SELECT 't' || substr(md5(random()::text || clock_timestamp()::text || e."id"), 1, 24), e."id", 0, 'Standard', now(), now()
FROM "Event" e;

-- ─── 4. Registration status, source, answers, ticket ───
ALTER TABLE "Registration"
  ADD COLUMN "answers" JSONB,
  ADD COLUMN "cancelledAt" TIMESTAMP(3),
  ADD COLUMN "decidedAt" TIMESTAMP(3),
  ADD COLUMN "decidedById" TEXT,
  ADD COLUMN "notGoingReason" "NotGoingReason",
  ADD COLUMN "source" "RegistrationSource" NOT NULL DEFAULT 'IMPORT',
  ADD COLUMN "status" "RegistrationStatus" NOT NULL DEFAULT 'GOING',
  ADD COLUMN "ticketTypeId" TEXT;

UPDATE "Registration" r
SET "ticketTypeId" = t."id"
FROM "TicketType" t
WHERE t."eventId" = r."eventId";

ALTER TABLE "Registration" ALTER COLUMN "ticketTypeId" SET NOT NULL;

CREATE INDEX "Registration_eventId_status_idx" ON "Registration"("eventId", "status");
CREATE INDEX "Registration_ticketTypeId_idx" ON "Registration"("ticketTypeId");

ALTER TABLE "Registration"
  ADD CONSTRAINT "Registration_ticketTypeId_fkey"
  FOREIGN KEY ("ticketTypeId") REFERENCES "TicketType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ─── 5. Registration form questions ───
CREATE TABLE "RegistrationQuestion" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "type" "QuestionType" NOT NULL,
    "label" TEXT NOT NULL,
    "helpText" TEXT,
    "required" BOOLEAN NOT NULL DEFAULT false,
    "config" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RegistrationQuestion_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "RegistrationQuestion_eventId_idx" ON "RegistrationQuestion"("eventId");

ALTER TABLE "RegistrationQuestion"
  ADD CONSTRAINT "RegistrationQuestion_eventId_fkey"
  FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
