-- Add new fields to OrganizerProfile for redesigned public page
ALTER TABLE "OrganizerProfile" 
  ADD COLUMN IF NOT EXISTS "jobTitle" TEXT,
  ADD COLUMN IF NOT EXISTS "secondaryRole" TEXT,
  ADD COLUMN IF NOT EXISTS "organizerId" TEXT,
  ADD COLUMN IF NOT EXISTS "isVerified" BOOLEAN DEFAULT false NOT NULL,
  ADD COLUMN IF NOT EXISTS "verifiedAt" TIMESTAMP;

-- Create unique index on organizerId
CREATE UNIQUE INDEX IF NOT EXISTS "OrganizerProfile_organizerId_key" 
  ON "OrganizerProfile"("organizerId") 
  WHERE "organizerId" IS NOT NULL;

-- Generate organizer IDs for existing profiles (ATB-0001, ATB-0002, etc.)
-- Using a CTE to generate sequential IDs
WITH numbered AS (
  SELECT 
    id,
    'ATB-' || LPAD((ROW_NUMBER() OVER (ORDER BY "createdAt"))::TEXT, 4, '0') as new_id
  FROM "OrganizerProfile"
  WHERE "organizerId" IS NULL
)
UPDATE "OrganizerProfile" op
SET "organizerId" = numbered.new_id
FROM numbered
WHERE op.id = numbered.id;
