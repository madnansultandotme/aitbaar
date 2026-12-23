CREATE TABLE "OfflineAttendanceMutation" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "dayId" TEXT NOT NULL,
    "participantId" TEXT NOT NULL,
    "clientMutationId" TEXT NOT NULL,
    "present" BOOLEAN NOT NULL,
    "recordedAt" TIMESTAMP(3) NOT NULL,
    "originalCheckedInAt" TIMESTAMP(3),
    "outcome" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OfflineAttendanceMutation_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "OfflineAttendanceMutation_eventId_clientMutationId_key"
ON "OfflineAttendanceMutation"("eventId", "clientMutationId");
CREATE INDEX "OfflineAttendanceMutation_eventId_idx" ON "OfflineAttendanceMutation"("eventId");
CREATE INDEX "OfflineAttendanceMutation_dayId_idx" ON "OfflineAttendanceMutation"("dayId");
CREATE INDEX "OfflineAttendanceMutation_participantId_idx" ON "OfflineAttendanceMutation"("participantId");
