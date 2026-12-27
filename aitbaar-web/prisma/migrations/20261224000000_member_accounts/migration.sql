-- Member accounts: soft delete with a 90-day restore window, and audit actions for account settings.
-- Additive only: new enum values, two nullable columns and one index. No existing rows change.

-- AlterEnum
ALTER TYPE "AuditAction" ADD VALUE 'ACCOUNT_PROFILE_UPDATED';
ALTER TYPE "AuditAction" ADD VALUE 'AUTH_PASSWORD_CHANGED';
ALTER TYPE "AuditAction" ADD VALUE 'AUTH_EMAIL_CHANGED';
ALTER TYPE "AuditAction" ADD VALUE 'AUTH_SESSION_REVOKED';
ALTER TYPE "AuditAction" ADD VALUE 'ACCOUNT_DELETION_REQUESTED';
ALTER TYPE "AuditAction" ADD VALUE 'ACCOUNT_RESTORED';
ALTER TYPE "AuditAction" ADD VALUE 'ACCOUNT_ANONYMIZED';

-- AlterTable
ALTER TABLE "user" ADD COLUMN "anonymizedAt" TIMESTAMP(3),
ADD COLUMN "deletedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "user_deletedAt_idx" ON "user"("deletedAt");
