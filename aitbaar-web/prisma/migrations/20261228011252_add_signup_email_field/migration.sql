-- AlterTable
ALTER TABLE "user" ADD COLUMN "signupEmail" TEXT;

-- Backfill signupEmail with current email for existing users
UPDATE "user" SET "signupEmail" = "email" WHERE "signupEmail" IS NULL;
