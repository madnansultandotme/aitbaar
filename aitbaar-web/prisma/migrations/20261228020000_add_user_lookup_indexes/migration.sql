-- Add indexes to optimize user lookups during authentication
-- These help with filtering and sorting in authorization checks

-- Index for role-based queries (admin vs host filtering)
CREATE INDEX IF NOT EXISTS "user_role_idx" ON "user"("role");

-- Index for suspended account checks
CREATE INDEX IF NOT EXISTS "user_suspendedAt_idx" ON "user"("suspendedAt");

-- Index for anonymized account checks  
CREATE INDEX IF NOT EXISTS "user_anonymizedAt_idx" ON "user"("anonymizedAt");

-- Composite index for active user checks (most common query pattern)
CREATE INDEX IF NOT EXISTS "user_active_lookup_idx" ON "user"("id", "suspendedAt", "deletedAt", "anonymizedAt") 
WHERE "suspendedAt" IS NULL AND "deletedAt" IS NULL AND "anonymizedAt" IS NULL;
