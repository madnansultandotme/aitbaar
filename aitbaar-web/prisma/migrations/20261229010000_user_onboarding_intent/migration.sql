CREATE TYPE "OnboardingIntent" AS ENUM ('ATTEND_EVENTS', 'HOST_EVENTS', 'BOTH');

ALTER TABLE "user"
ADD COLUMN "onboardingIntent" "OnboardingIntent";
