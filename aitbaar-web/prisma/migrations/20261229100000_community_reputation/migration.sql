ALTER TABLE "Participant"
  ADD COLUMN "leaderboardOptIn" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "leaderboardDisplayName" TEXT;

CREATE TABLE "ParticipantAchievement" (
  "id" TEXT NOT NULL,
  "participantId" TEXT NOT NULL,
  "key" TEXT NOT NULL,
  "unlockedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ParticipantAchievement_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "OrganizerAchievement" (
  "id" TEXT NOT NULL,
  "organizerProfileId" TEXT NOT NULL,
  "key" TEXT NOT NULL,
  "unlockedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OrganizerAchievement_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ParticipantAchievement_participantId_key_key"
  ON "ParticipantAchievement"("participantId", "key");
CREATE INDEX "ParticipantAchievement_key_unlockedAt_idx"
  ON "ParticipantAchievement"("key", "unlockedAt");
CREATE UNIQUE INDEX "OrganizerAchievement_organizerProfileId_key_key"
  ON "OrganizerAchievement"("organizerProfileId", "key");
CREATE INDEX "OrganizerAchievement_key_unlockedAt_idx"
  ON "OrganizerAchievement"("key", "unlockedAt");

CREATE INDEX "Event_status_visibility_publicPageEnabled_date_idx"
  ON "Event"("status", "visibility", "publicPageEnabled", "date");
CREATE INDEX "Attendance_eventId_status_participantId_idx"
  ON "Attendance"("eventId", "status", "participantId");

ALTER TABLE "ParticipantAchievement"
  ADD CONSTRAINT "ParticipantAchievement_participantId_fkey"
  FOREIGN KEY ("participantId") REFERENCES "Participant"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OrganizerAchievement"
  ADD CONSTRAINT "OrganizerAchievement_organizerProfileId_fkey"
  FOREIGN KEY ("organizerProfileId") REFERENCES "OrganizerProfile"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
