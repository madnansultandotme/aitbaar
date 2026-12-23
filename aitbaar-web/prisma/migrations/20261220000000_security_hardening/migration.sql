-- Security hardening (security-audit/04-vulnerability-findings.md).
-- Hand-written: new NOT NULL columns are added nullable, backfilled, then constrained.

-- ───────── F-12: new audit actions ─────────
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'REGISTRATION_GUEST_UPDATED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'ATTENDANCE_SELF_CHECKED_IN';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'PARTICIPANT_VERIFIED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'AUTH_SIGNED_IN';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'AUTH_SIGN_IN_FAILED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'AUTH_SIGNED_OUT';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'AUTH_PASSWORD_RESET';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'AUTH_TWO_FACTOR_CHANGED';

-- ───────── F-01 / F-02: guest details belong to each registration ─────────
ALTER TABLE "Registration" ADD COLUMN "name" TEXT;
ALTER TABLE "Registration" ADD COLUMN "phone" TEXT;
ALTER TABLE "Registration" ADD COLUMN "organization" TEXT;
ALTER TABLE "Registration" ADD COLUMN "role" TEXT;

-- Existing registrations keep exactly what organizers see today.
UPDATE "Registration" r
SET "name" = p."name", "phone" = p."phone", "organization" = p."organization", "role" = p."role"
FROM "Participant" p
WHERE p."id" = r."participantId";

ALTER TABLE "Registration" ALTER COLUMN "name" SET NOT NULL;

-- Certificates freeze the printed name at issue time.
ALTER TABLE "Certificate" ADD COLUMN "participantName" TEXT;
ALTER TABLE "Certificate" ADD COLUMN "participantOrganization" TEXT;

UPDATE "Certificate" c
SET "participantName" = p."name", "participantOrganization" = p."organization"
FROM "Participant" p
WHERE p."id" = c."participantId";

ALTER TABLE "Certificate" ALTER COLUMN "participantName" SET NOT NULL;

-- ───────── F-05: optional live check-in code ─────────
ALTER TABLE "Event" ADD COLUMN "checkInLiveCode" BOOLEAN NOT NULL DEFAULT false;

-- ───────── F-08: registrations wait for email confirmation ─────────
CREATE TABLE "RegistrationIntent" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RegistrationIntent_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "RegistrationIntent_tokenHash_key" ON "RegistrationIntent"("tokenHash");
CREATE INDEX "RegistrationIntent_expiresAt_idx" ON "RegistrationIntent"("expiresAt");
CREATE INDEX "RegistrationIntent_email_idx" ON "RegistrationIntent"("email");

-- ───────── F-10: two-factor authentication (Better Auth plugin) ─────────
ALTER TABLE "user" ADD COLUMN "twoFactorEnabled" BOOLEAN DEFAULT false;

CREATE TABLE "twoFactor" (
    "id" TEXT NOT NULL,
    "secret" TEXT NOT NULL,
    "backupCodes" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "verified" BOOLEAN DEFAULT true,
    "failedVerificationCount" INTEGER DEFAULT 0,
    "lockedUntil" TIMESTAMP(3),

    CONSTRAINT "twoFactor_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "twoFactor_secret_idx" ON "twoFactor"("secret");
CREATE INDEX "twoFactor_userId_idx" ON "twoFactor"("userId");
ALTER TABLE "twoFactor" ADD CONSTRAINT "twoFactor_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ───────── F-03 / F-09: email verification becomes required in production ─────────
-- Accounts that already exist were created and used before the requirement; keep them able to sign in.
UPDATE "user" SET "emailVerified" = true WHERE "emailVerified" = false;

-- ───────── F-12: the audit log is append-only in the database too ─────────
-- Allowed: inserts; the ON DELETE SET NULL update when a user is deleted; and maintenance that sets
-- `aitbaar.audit_maintenance = on` for its own transaction (test cleanup only).
CREATE OR REPLACE FUNCTION "audit_log_append_only"() RETURNS trigger AS $$
BEGIN
  IF current_setting('aitbaar.audit_maintenance', true) = 'on' THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE'
     AND OLD."userId" IS NOT NULL AND NEW."userId" IS NULL
     AND NEW."id" = OLD."id"
     AND NEW."action" = OLD."action"
     AND NEW."entityType" = OLD."entityType"
     AND NEW."entityId" = OLD."entityId"
     AND NEW."metadata" IS NOT DISTINCT FROM OLD."metadata"
     AND NEW."createdAt" = OLD."createdAt" THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'AuditLog is append-only (% blocked)', TG_OP USING ERRCODE = 'insufficient_privilege';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "audit_log_append_only_row"
BEFORE UPDATE OR DELETE ON "AuditLog"
FOR EACH ROW EXECUTE FUNCTION "audit_log_append_only"();

CREATE OR REPLACE FUNCTION "audit_log_no_truncate"() RETURNS trigger AS $$
BEGIN
  IF current_setting('aitbaar.audit_maintenance', true) = 'on' THEN RETURN NULL; END IF;
  RAISE EXCEPTION 'AuditLog is append-only (TRUNCATE blocked)' USING ERRCODE = 'insufficient_privilege';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "audit_log_no_truncate_stmt"
BEFORE TRUNCATE ON "AuditLog"
FOR EACH STATEMENT EXECUTE FUNCTION "audit_log_no_truncate"();
