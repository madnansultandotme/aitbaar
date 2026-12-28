ALTER TYPE "AuditAction" ADD VALUE 'REGISTRATION_REMOVED';

-- Public registrations created after the per-day migration also need all event days assigned.
INSERT INTO "registration_day" ("id", "registrationId", "dayId", "createdAt")
SELECT gen_random_uuid(), r."id", d."id", NOW()
FROM "Registration" r
JOIN "EventDay" d ON d."eventId" = r."eventId"
WHERE NOT EXISTS (
  SELECT 1
  FROM "registration_day" rd
  WHERE rd."registrationId" = r."id" AND rd."dayId" = d."id"
);
