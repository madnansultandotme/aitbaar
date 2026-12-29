import { Prisma } from "@/generated/prisma/client";
import { safeAvatarUrl } from "@/lib/avatar";
import { db, type DbClient } from "@/lib/db/client";
import { AppError } from "@/lib/errors";
import {
  evaluateAchievements,
  organizerMetrics,
  participantMetrics,
  type AchievementDefinition,
  type OrganizerMetrics,
  type ParticipantMetrics,
} from "@/lib/reputation/scoring";

export type LeaderboardPeriod = "all" | "year" | "month";
export type LeaderboardTab = "participants" | "organizers" | "events";
const PAGE_SIZE = 20;

function bounds(period: LeaderboardPeriod, now = new Date()) {
  if (period === "all") return null;
  if (period === "year") {
    return { start: new Date(Date.UTC(now.getUTCFullYear(), 0, 1)), end: new Date(Date.UTC(now.getUTCFullYear() + 1, 0, 1)) };
  }
  return { start: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)), end: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)) };
}

function pageNumber(value: number) {
  return Number.isSafeInteger(value) && value > 0 ? Math.min(value, 10_000) : 1;
}

function searchTerm(value: string | undefined) {
  const cleaned = (value ?? "").trim().slice(0, 80);
  return cleaned || null;
}

function currentAchievements(scope: "PARTICIPANT", metrics: ParticipantMetrics): AchievementDefinition[];
function currentAchievements(scope: "ORGANIZER", metrics: OrganizerMetrics): AchievementDefinition[];
function currentAchievements(scope: "PARTICIPANT" | "ORGANIZER", metrics: ParticipantMetrics | OrganizerMetrics) {
  return evaluateAchievements(scope, metrics);
}

function participantActivity(boundsValue: ReturnType<typeof bounds>) {
  const dateFilter = boundsValue
    ? Prisma.sql`AND a."checkedInAt" >= ${boundsValue.start} AND a."checkedInAt" < ${boundsValue.end}`
    : Prisma.empty;
  return Prisma.sql`
    WITH valid_attendance AS (
      SELECT DISTINCT a."participantId", a."eventId", e."createdById", e."category",
        date_trunc('month', a."checkedInAt") AS "activeMonth"
      FROM "Attendance" a
      JOIN "EventDay" d ON d."id" = a."dayId" AND d."eventId" = a."eventId"
      JOIN "Event" e ON e."id" = a."eventId" AND e."status" NOT IN ('DRAFT', 'CANCELLED')
      JOIN "user" u ON u."id" = e."createdById" AND u."role" = 'HOST'
        AND u."suspendedAt" IS NULL AND u."deletedAt" IS NULL AND u."anonymizedAt" IS NULL
      JOIN "Registration" r ON r."eventId" = a."eventId" AND r."participantId" = a."participantId" AND r."status" = 'GOING'
      JOIN "registration_day" rd ON rd."registrationId" = r."id" AND rd."dayId" = a."dayId"
      WHERE a."status" = 'PRESENT' ${dateFilter}
    ), participant_totals AS (
      SELECT "participantId", COUNT(DISTINCT "eventId")::int AS "eventsAttended",
        COUNT(DISTINCT "createdById")::int AS "organizerCount",
        COUNT(DISTINCT "activeMonth")::int AS "activeMonths",
        COUNT(DISTINCT "category") FILTER (WHERE "category" <> 'OTHER')::int AS "categoryCount"
      FROM valid_attendance
      GROUP BY "participantId"
    )`;
}

async function participantMetricsForIds(participantIds: string[], client: DbClient = db) {
  if (participantIds.length === 0) return [] as Array<{ participantId: string; metrics: ParticipantMetrics }>;
  const base = participantActivity(null);
  const rows = await client.$queryRaw<Array<{
    participantId: string;
    eventsAttended: number;
    organizerCount: number;
    activeMonths: number;
    categoryCount: number;
    eligibleEvents: number;
    attendedEligibleEvents: number;
  }>>(Prisma.sql`
    ${base}, eligible_registrations AS (
      SELECT r."participantId", r."eventId",
        EXISTS (
          SELECT 1 FROM "Attendance" a
          JOIN "EventDay" d ON d."id" = a."dayId" AND d."eventId" = a."eventId"
          JOIN "registration_day" rd ON rd."registrationId" = r."id" AND rd."dayId" = a."dayId"
          WHERE a."eventId" = r."eventId" AND a."participantId" = r."participantId" AND a."status" = 'PRESENT'
        ) AS "attended"
      FROM "Registration" r
      JOIN "Event" e ON e."id" = r."eventId" AND e."status" = 'COMPLETED'
      JOIN "user" u ON u."id" = e."createdById" AND u."role" = 'HOST'
        AND u."suspendedAt" IS NULL AND u."deletedAt" IS NULL AND u."anonymizedAt" IS NULL
      WHERE r."attendanceEligibleAt" IS NOT NULL
    ), reliability_totals AS (
      SELECT "participantId", COUNT(*)::int AS "eligibleEvents",
        COUNT(*) FILTER (WHERE "attended")::int AS "attendedEligibleEvents"
      FROM eligible_registrations GROUP BY "participantId"
    )
    SELECT p."id" AS "participantId",
      COALESCE(t."eventsAttended", 0)::int AS "eventsAttended",
      COALESCE(t."organizerCount", 0)::int AS "organizerCount",
      COALESCE(t."activeMonths", 0)::int AS "activeMonths",
      COALESCE(t."categoryCount", 0)::int AS "categoryCount",
      COALESCE(rt."eligibleEvents", 0)::int AS "eligibleEvents",
      COALESCE(rt."attendedEligibleEvents", 0)::int AS "attendedEligibleEvents"
    FROM "Participant" p
    LEFT JOIN participant_totals t ON t."participantId" = p."id"
    LEFT JOIN reliability_totals rt ON rt."participantId" = p."id"
    WHERE p."id" IN (${Prisma.join(participantIds)})
  `);
  return rows.map((row) => ({ participantId: row.participantId, metrics: participantMetrics(row) }));
}

async function persistParticipantAchievements(participantIds: string[]) {
  const uniqueIds = [...new Set(participantIds)];
  if (!uniqueIds.length) return;

  await db.$transaction(async (tx) => {
    await tx.$queryRaw(Prisma.sql`
      SELECT "id" FROM "Participant"
      WHERE "id" IN (${Prisma.join(uniqueIds)})
      ORDER BY "id"
      FOR UPDATE
    `);
    const rows = await participantMetricsForIds(uniqueIds, tx);
    const qualifiedKeysByParticipant = new Map(rows.map(({ participantId, metrics }) => [
      participantId,
      currentAchievements("PARTICIPANT", metrics).map(({ key }) => key),
    ]));
    const existing = await tx.participantAchievement.findMany({
      where: { participantId: { in: uniqueIds } },
      select: { participantId: true, key: true },
    });
    const existingKeys = new Set(existing.map(({ participantId, key }) => `${participantId}:${key}`));
    const unlocks = rows.flatMap(({ participantId }) => (qualifiedKeysByParticipant.get(participantId) ?? [])
      .filter((key) => !existingKeys.has(`${participantId}:${key}`))
      .map((key) => ({ participantId, key })));
    const reconciliationFilters = uniqueIds.map((participantId) => {
      const qualifiedKeys = qualifiedKeysByParticipant.get(participantId) ?? [];
      return qualifiedKeys.length ? { participantId, key: { notIn: qualifiedKeys } } : { participantId };
    });

    await tx.participantAchievement.deleteMany({ where: { OR: reconciliationFilters } });
    if (unlocks.length) await tx.participantAchievement.createMany({ data: unlocks, skipDuplicates: true });
  });
}

async function organizerMetricsForUsers(userIds: string[], range: ReturnType<typeof bounds> = null, client: DbClient = db) {
  if (!userIds.length) return [] as Array<{ profileId: string; userId: string; metrics: OrganizerMetrics }>;
  const dateFilter = range
    ? Prisma.sql`AND COALESCE(e."completedAt", e."date") >= ${range.start} AND COALESCE(e."completedAt", e."date") < ${range.end}`
    : Prisma.empty;
  const rows = await client.$queryRaw<Array<{
    profileId: string;
    userId: string;
    qualifyingEvents: number;
    uniqueParticipants: number;
    attendeeVisits: number;
    repeatParticipants: number;
    activeMonths: number;
    eligibleRegistrations: number;
    attendedRegistrations: number;
    highAttendanceEvents: number;
  }>>(Prisma.sql`
    WITH event_participants AS (
      SELECT DISTINCT e."id" AS "eventId", e."createdById", a."participantId",
        date_trunc('month', COALESCE(e."completedAt", e."date")) AS "activeMonth"
      FROM "Event" e
      JOIN "user" u ON u."id" = e."createdById" AND u."role" = 'HOST'
        AND u."suspendedAt" IS NULL AND u."deletedAt" IS NULL AND u."anonymizedAt" IS NULL
      JOIN "Attendance" a ON a."eventId" = e."id" AND a."status" = 'PRESENT'
      JOIN "EventDay" d ON d."id" = a."dayId" AND d."eventId" = e."id"
      JOIN "Registration" r ON r."eventId" = e."id" AND r."participantId" = a."participantId" AND r."status" = 'GOING'
      JOIN "registration_day" rd ON rd."registrationId" = r."id" AND rd."dayId" = a."dayId"
      WHERE e."status" = 'COMPLETED' AND e."visibility" = 'public' AND e."publicPageEnabled" = true
        AND e."createdById" IN (${Prisma.join(userIds)}) ${dateFilter}
    ), attendee_counts AS (
      SELECT "createdById", "participantId", COUNT(DISTINCT "eventId")::int AS "eventCount"
      FROM event_participants GROUP BY "createdById", "participantId"
    ), totals AS (
      SELECT ep."createdById", COUNT(DISTINCT ep."eventId")::int AS "qualifyingEvents",
        COUNT(DISTINCT ep."participantId")::int AS "uniqueParticipants",
        COUNT(*)::int AS "attendeeVisits",
        COUNT(DISTINCT ep."activeMonth")::int AS "activeMonths",
        (SELECT COUNT(*)::int FROM attendee_counts ac WHERE ac."createdById" = ep."createdById" AND ac."eventCount" > 1) AS "repeatParticipants"
      FROM event_participants ep GROUP BY ep."createdById"
    ), eligible_registrations AS (
      SELECT r."eventId", e."createdById", r."participantId",
        EXISTS (
          SELECT 1 FROM "Attendance" a
          JOIN "EventDay" d ON d."id" = a."dayId" AND d."eventId" = a."eventId"
          JOIN "registration_day" rd ON rd."registrationId" = r."id" AND rd."dayId" = a."dayId"
          WHERE a."eventId" = r."eventId" AND a."participantId" = r."participantId" AND a."status" = 'PRESENT'
        ) AS "attended"
      FROM "Registration" r
      JOIN "Event" e ON e."id" = r."eventId" AND e."status" = 'COMPLETED'
      JOIN "user" u ON u."id" = e."createdById" AND u."role" = 'HOST'
        AND u."suspendedAt" IS NULL AND u."deletedAt" IS NULL AND u."anonymizedAt" IS NULL
      JOIN (SELECT DISTINCT "eventId", "createdById" FROM event_participants) qualifying
        ON qualifying."eventId" = r."eventId" AND qualifying."createdById" = e."createdById"
      WHERE r."attendanceEligibleAt" IS NOT NULL AND e."visibility" = 'public' AND e."publicPageEnabled" = true
        AND e."createdById" IN (${Prisma.join(userIds)}) ${dateFilter}
    ), event_quality AS (
      SELECT "eventId", "createdById", COUNT(*)::int AS "eligible", COUNT(*) FILTER (WHERE "attended")::int AS "attended"
      FROM eligible_registrations GROUP BY "eventId", "createdById"
    ), quality_totals AS (
      SELECT "createdById", SUM("eligible")::int AS "eligibleRegistrations", SUM("attended")::int AS "attendedRegistrations",
        COUNT(*) FILTER (WHERE "eligible" >= 10 AND "attended"::numeric / NULLIF("eligible", 0) >= 0.90)::int AS "highAttendanceEvents"
      FROM event_quality GROUP BY "createdById"
    )
    SELECT op."id" AS "profileId", op."userId", t."qualifyingEvents", t."uniqueParticipants", t."attendeeVisits",
      t."repeatParticipants", t."activeMonths", COALESCE(q."eligibleRegistrations", 0)::int AS "eligibleRegistrations",
      COALESCE(q."attendedRegistrations", 0)::int AS "attendedRegistrations",
      COALESCE(q."highAttendanceEvents", 0)::int AS "highAttendanceEvents"
    FROM totals t JOIN "OrganizerProfile" op ON op."userId" = t."createdById"
    LEFT JOIN quality_totals q ON q."createdById" = t."createdById"
  `);
  return rows.map((row) => ({ profileId: row.profileId, userId: row.userId, metrics: organizerMetrics(row) }));
}

async function organizerMetricsForUser(userId: string, range: ReturnType<typeof bounds> = null) {
  const rows = await organizerMetricsForUsers([userId], range);
  const row = rows[0];
  return row ? { profileId: row.profileId, metrics: row.metrics } : null;
}

async function persistOrganizerAchievementMetrics(profileIds: string[]) {
  const uniqueIds = [...new Set(profileIds)];
  if (!uniqueIds.length) return;

  await db.$transaction(async (tx) => {
    const profiles = await tx.$queryRaw<Array<{ id: string; userId: string }>>(Prisma.sql`
      SELECT "id", "userId" FROM "OrganizerProfile"
      WHERE "id" IN (${Prisma.join(uniqueIds)})
      ORDER BY "id"
      FOR UPDATE
    `);
    if (!profiles.length) return;

    const metrics = await organizerMetricsForUsers(profiles.map(({ userId }) => userId), null, tx);
    const metricsByProfile = new Map(metrics.map(({ profileId, metrics: value }) => [profileId, value]));
    const qualifiedKeysByProfile = new Map(profiles.map(({ id }) => {
      const value = metricsByProfile.get(id);
      return [id, value ? currentAchievements("ORGANIZER", value).map(({ key }) => key) : []] as const;
    }));
    const existing = await tx.organizerAchievement.findMany({
      where: { organizerProfileId: { in: profiles.map(({ id }) => id) } },
      select: { organizerProfileId: true, key: true },
    });
    const existingKeys = new Set(existing.map(({ organizerProfileId, key }) => `${organizerProfileId}:${key}`));
    const unlocks = profiles.flatMap(({ id }) => (qualifiedKeysByProfile.get(id) ?? [])
      .filter((key) => !existingKeys.has(`${id}:${key}`))
      .map((key) => ({ organizerProfileId: id, key })));
    const reconciliationFilters = profiles.map(({ id }) => {
      const qualifiedKeys = qualifiedKeysByProfile.get(id) ?? [];
      return qualifiedKeys.length ? { organizerProfileId: id, key: { notIn: qualifiedKeys } } : { organizerProfileId: id };
    });

    await tx.organizerAchievement.deleteMany({ where: { OR: reconciliationFilters } });
    if (unlocks.length) await tx.organizerAchievement.createMany({ data: unlocks, skipDuplicates: true });
  });
}

async function persistOrganizerAchievements(userId: string) {
  const profile = await db.organizerProfile.findUnique({ where: { userId }, select: { id: true } });
  if (profile) await persistOrganizerAchievementMetrics([profile.id]);
}

/** Recalculate after attendance mutations. Achievements are idempotent and their unique keys prevent duplicate unlocks. */
async function refreshOrganizerForEvent(eventId: string) {
  const event = await db.event.findUnique({ where: { id: eventId }, select: { createdById: true } });
  if (event) await persistOrganizerAchievements(event.createdById);
}

export async function refreshOrganizerAchievementsForEvent(eventId: string) {
  try {
    await refreshOrganizerForEvent(eventId);
  } catch (error) {
    console.error("Organizer achievement refresh failed:", error instanceof Error ? error.message : "unknown error");
  }
}

export async function refreshParticipantAchievementsForEvent(eventId: string) {
  try {
    const participants = await db.registration.findMany({
      where: { eventId },
      select: { participantId: true },
      distinct: ["participantId"],
    });
    const participantIds = participants.map(({ participantId }) => participantId);
    for (let start = 0; start < participantIds.length; start += 500) {
      await persistParticipantAchievements(participantIds.slice(start, start + 500));
    }
  } catch (error) {
    console.error("Participant achievement refresh failed:", error instanceof Error ? error.message : "unknown error");
  }
}

export async function refreshReputationAfterAttendance(eventId: string, participantIds: string[]) {
  const outcomes = await Promise.allSettled([
    persistParticipantAchievements(participantIds),
    refreshOrganizerForEvent(eventId),
  ]);
  for (const outcome of outcomes) {
    if (outcome.status === "rejected") {
      console.error("Reputation achievement refresh failed:", outcome.reason instanceof Error ? outcome.reason.message : "unknown error");
    }
  }
}

export async function getParticipantLeaderboardPreference(participantId: string) {
  const participant = await db.participant.findUnique({
    where: { id: participantId },
    select: { leaderboardOptIn: true, leaderboardDisplayName: true, name: true },
  });
  if (!participant) return null;
  return {
    enabled: participant.leaderboardOptIn,
    displayName: participant.leaderboardDisplayName ?? "",
    suggestedName: participant.name,
  };
}

export async function setParticipantLeaderboardPreference(participantId: string, input: { enabled: boolean; displayName: string }) {
  const displayName = input.displayName.trim();
  if (typeof input.enabled !== "boolean") throw new AppError("INVALID_INPUT", "Choose whether your leaderboard profile is public.");
  if (input.enabled && (displayName.length < 2 || displayName.length > 40 || /[\r\n\t]/.test(displayName))) {
    throw new AppError("INVALID_INPUT", "Choose a public display name between 2 and 40 characters.");
  }
  await db.participant.update({
    where: { id: participantId },
    data: { leaderboardOptIn: input.enabled, leaderboardDisplayName: displayName || null },
  });
}

export async function getParticipantReputation(participantId: string) {
  await persistParticipantAchievements([participantId]);
  const values = await participantMetricsForIds([participantId]);
  const metrics = values[0]?.metrics ?? participantMetrics({ eventsAttended: 0, organizerCount: 0, activeMonths: 0 });
  const achievements = currentAchievements("PARTICIPANT", metrics);
  const records = await db.participantAchievement.findMany({
    where: { participantId, key: { in: achievements.map(({ key }) => key) } },
    select: { key: true, unlockedAt: true },
  });
  const unlockedAt = new Map(records.map((record) => [record.key, record.unlockedAt]));
  return { metrics, achievements: achievements.map((achievement) => ({ ...achievement, unlockedAt: unlockedAt.get(achievement.key) ?? null })) };
}

export async function getOrganizerReputation(userId: string) {
  await persistOrganizerAchievements(userId);
  const result = await organizerMetricsForUser(userId);
  if (!result) return null;
  const achievements = currentAchievements("ORGANIZER", result.metrics);
  const records = await db.organizerAchievement.findMany({
    where: { organizerProfileId: result.profileId, key: { in: achievements.map(({ key }) => key) } },
    select: { key: true, unlockedAt: true },
  });
  const unlockedAt = new Map(records.map((record) => [record.key, record.unlockedAt]));
  return {
    metrics: result.metrics,
    achievements: achievements.map((achievement) => ({ ...achievement, unlockedAt: unlockedAt.get(achievement.key) ?? null })),
  };
}

export async function getParticipantLeaderboard(input: { period: LeaderboardPeriod; page?: number; search?: string }) {
  const range = bounds(input.period);
  const currentPage = pageNumber(input.page ?? 1);
  const offset = (currentPage - 1) * PAGE_SIZE;
  const search = searchTerm(input.search);
  const activity = participantActivity(range);
  const searchFilter = search ? Prisma.sql`AND NULLIF(p."leaderboardDisplayName", '') ILIKE ${`%${search}%`}` : Prisma.empty;
  const rankedSearchFilter = search ? Prisma.sql`WHERE "displayName" ILIKE ${`%${search}%`}` : Prisma.empty;
  const [rows, counts] = await Promise.all([
    db.$queryRaw<Array<{
      participantId: string;
      displayName: string;
      eventsAttended: number;
      rank: number;
      organizerCount: number;
      activeMonths: number;
      categoryCount: number;
      score: number;
    }>>(Prisma.sql`
      ${activity}, scored AS (
        SELECT p."id" AS "participantId", NULLIF(p."leaderboardDisplayName", '') AS "displayName",
          t."eventsAttended", t."organizerCount", t."activeMonths", t."categoryCount",
          (t."eventsAttended" * 10 + LEAST(t."organizerCount", 20) * 5 + LEAST(t."activeMonths", 12) * 2 + LEAST(t."categoryCount", 5) * 2)::int AS "score"
        FROM "Participant" p JOIN participant_totals t ON t."participantId" = p."id"
        WHERE p."leaderboardOptIn" = true AND NULLIF(p."leaderboardDisplayName", '') IS NOT NULL
      ), ranked AS (
        SELECT *, ROW_NUMBER() OVER (ORDER BY "score" DESC, "eventsAttended" DESC, "organizerCount" DESC, "categoryCount" DESC, lower("displayName"), "participantId")::int AS "rank"
        FROM scored
      )
      SELECT * FROM ranked ${rankedSearchFilter}
      ORDER BY "score" DESC, "eventsAttended" DESC, "organizerCount" DESC, "categoryCount" DESC, lower("displayName"), "participantId"
      LIMIT ${PAGE_SIZE} OFFSET ${offset}
    `),
    db.$queryRaw<Array<{ total: number }>>(Prisma.sql`
      ${activity}
      SELECT COUNT(*)::int AS total
      FROM "Participant" p JOIN participant_totals t ON t."participantId" = p."id"
      WHERE p."leaderboardOptIn" = true AND NULLIF(p."leaderboardDisplayName", '') IS NOT NULL ${searchFilter}
    `),
  ]);
  const ids = rows.map(({ participantId }) => participantId);
  await persistParticipantAchievements(ids);
  const [allTimeRows, unlocks] = ids.length ? await Promise.all([
    participantMetricsForIds(ids),
    db.participantAchievement.findMany({ where: { participantId: { in: ids } }, select: { participantId: true, key: true, unlockedAt: true } }),
  ]) : [[], []];
  const metricsByParticipant = new Map(allTimeRows.map(({ participantId, metrics }) => [participantId, metrics]));
  const unlockMap = new Map<string, Date>();
  for (const record of unlocks) unlockMap.set(`${record.participantId}:${record.key}`, record.unlockedAt);
  return {
    page: currentPage,
    pageSize: PAGE_SIZE,
    total: counts[0]?.total ?? 0,
    items: rows.map((row) => {
      const metrics = participantMetrics(row);
      return {
        rank: row.rank,
        displayName: row.displayName,
        score: metrics.score,
        eventsAttended: metrics.eventsAttended,
        organizerCount: metrics.organizerCount,
        categoryCount: metrics.categoryCount,
        eligibleEvents: metricsByParticipant.get(row.participantId)?.eligibleEvents ?? 0,
        attendanceRate: (metricsByParticipant.get(row.participantId)?.eligibleEvents ?? 0) > 0
          ? metricsByParticipant.get(row.participantId)!.attendanceRate
          : null,
        achievements: currentAchievements("PARTICIPANT", metricsByParticipant.get(row.participantId) ?? metrics).map((achievement) => ({
          ...achievement,
          unlockedAt: unlockMap.get(`${row.participantId}:${achievement.key}`) ?? null,
        })),
      };
    }),
  };
}

export async function getOrganizerLeaderboard(input: { period: LeaderboardPeriod; page?: number; search?: string }) {
  const range = bounds(input.period);
  const currentPage = pageNumber(input.page ?? 1);
  const offset = (currentPage - 1) * PAGE_SIZE;
  const search = searchTerm(input.search);
  const dateFilter = range
    ? Prisma.sql`AND COALESCE(e."completedAt", e."date") >= ${range.start} AND COALESCE(e."completedAt", e."date") < ${range.end}`
    : Prisma.empty;
  const searchFilter = search ? Prisma.sql`AND op."displayName" ILIKE ${`%${search}%`}` : Prisma.empty;
  const rankedSearchFilter = search ? Prisma.sql`WHERE "displayName" ILIKE ${`%${search}%`}` : Prisma.empty;
  const [rows, counts] = await Promise.all([
    db.$queryRaw<Array<{
      profileId: string;
      userId: string;
      displayName: string;
      slug: string;
      image: string | null;
      qualifyingEvents: number;
      uniqueParticipants: number;
      attendeeVisits: number;
      repeatParticipants: number;
      activeMonths: number;
      eligibleRegistrations: number;
      attendedRegistrations: number;
      highAttendanceEvents: number;
      score: number;
      rank: number;
    }>>(Prisma.sql`
      WITH event_participants AS (
        SELECT DISTINCT e."id" AS "eventId", e."createdById", a."participantId",
          date_trunc('month', COALESCE(e."completedAt", e."date")) AS "activeMonth"
        FROM "Event" e
        JOIN "user" u ON u."id" = e."createdById" AND u."role" = 'HOST'
          AND u."suspendedAt" IS NULL AND u."deletedAt" IS NULL AND u."anonymizedAt" IS NULL
        JOIN "Attendance" a ON a."eventId" = e."id" AND a."status" = 'PRESENT'
        JOIN "EventDay" d ON d."id" = a."dayId" AND d."eventId" = e."id"
        JOIN "Registration" r ON r."eventId" = e."id" AND r."participantId" = a."participantId" AND r."status" = 'GOING'
        JOIN "registration_day" rd ON rd."registrationId" = r."id" AND rd."dayId" = a."dayId"
        WHERE e."status" = 'COMPLETED' AND e."visibility" = 'public' AND e."publicPageEnabled" = true ${dateFilter}
      ), attendee_counts AS (
        SELECT "createdById", "participantId", COUNT(DISTINCT "eventId")::int AS "eventCount"
        FROM event_participants GROUP BY "createdById", "participantId"
      ), totals AS (
        SELECT ep."createdById", COUNT(DISTINCT ep."eventId")::int AS "qualifyingEvents",
          COUNT(DISTINCT ep."participantId")::int AS "uniqueParticipants", COUNT(*)::int AS "attendeeVisits",
          COUNT(DISTINCT ep."activeMonth")::int AS "activeMonths",
          (SELECT COUNT(*)::int FROM attendee_counts ac WHERE ac."createdById" = ep."createdById" AND ac."eventCount" > 1) AS "repeatParticipants"
        FROM event_participants ep GROUP BY ep."createdById"
      ), eligible_registrations AS (
        SELECT r."eventId", e."createdById", r."participantId",
          EXISTS (
            SELECT 1 FROM "Attendance" a
            JOIN "EventDay" d ON d."id" = a."dayId" AND d."eventId" = a."eventId"
            JOIN "registration_day" rd ON rd."registrationId" = r."id" AND rd."dayId" = a."dayId"
            WHERE a."eventId" = r."eventId" AND a."participantId" = r."participantId" AND a."status" = 'PRESENT'
          ) AS "attended"
        FROM "Registration" r
        JOIN "Event" e ON e."id" = r."eventId" AND e."status" = 'COMPLETED'
        JOIN "user" u ON u."id" = e."createdById" AND u."role" = 'HOST'
          AND u."suspendedAt" IS NULL AND u."deletedAt" IS NULL AND u."anonymizedAt" IS NULL
        JOIN (SELECT DISTINCT "eventId", "createdById" FROM event_participants) qualifying
          ON qualifying."eventId" = r."eventId" AND qualifying."createdById" = e."createdById"
        WHERE r."attendanceEligibleAt" IS NOT NULL AND e."visibility" = 'public' AND e."publicPageEnabled" = true ${dateFilter}
      ), event_quality AS (
        SELECT "eventId", "createdById", COUNT(*)::int AS "eligible", COUNT(*) FILTER (WHERE "attended")::int AS "attended"
        FROM eligible_registrations GROUP BY "eventId", "createdById"
      ), quality_totals AS (
        SELECT "createdById", SUM("eligible")::int AS "eligibleRegistrations", SUM("attended")::int AS "attendedRegistrations",
          COUNT(*) FILTER (WHERE "eligible" >= 10 AND "attended"::numeric / NULLIF("eligible", 0) >= 0.90)::int AS "highAttendanceEvents"
        FROM event_quality GROUP BY "createdById"
      ), scored AS (
        SELECT op."id" AS "profileId", op."userId", op."displayName", op."slug", u."image",
          t."qualifyingEvents", t."uniqueParticipants", t."attendeeVisits", t."repeatParticipants", t."activeMonths",
          COALESCE(q."eligibleRegistrations", 0)::int AS "eligibleRegistrations",
          COALESCE(q."attendedRegistrations", 0)::int AS "attendedRegistrations",
          COALESCE(q."highAttendanceEvents", 0)::int AS "highAttendanceEvents",
          (LEAST(t."uniqueParticipants", 1000) * 2 + LEAST(t."repeatParticipants", 100) * 5 + LEAST(t."qualifyingEvents", 10) * 5
            + CASE WHEN COALESCE(q."eligibleRegistrations", 0) > 0 THEN ROUND(q."attendedRegistrations"::numeric / q."eligibleRegistrations" * 100)::int ELSE 0 END)::int AS "score"
        FROM totals t JOIN "OrganizerProfile" op ON op."userId" = t."createdById"
        JOIN "user" u ON u."id" = t."createdById"
        LEFT JOIN quality_totals q ON q."createdById" = t."createdById"
      ), ranked AS (
        SELECT *, ROW_NUMBER() OVER (ORDER BY "score" DESC, "uniqueParticipants" DESC, "repeatParticipants" DESC, lower("displayName"), "profileId")::int AS "rank"
        FROM scored
      )
      SELECT * FROM ranked ${rankedSearchFilter}
      ORDER BY "score" DESC, "uniqueParticipants" DESC, "repeatParticipants" DESC, lower("displayName"), "profileId"
      LIMIT ${PAGE_SIZE} OFFSET ${offset}
    `),
    db.$queryRaw<Array<{ total: number }>>(Prisma.sql`
      WITH event_participants AS (
        SELECT DISTINCT e."id" AS "eventId", e."createdById", a."participantId"
        FROM "Event" e
        JOIN "user" u ON u."id" = e."createdById" AND u."role" = 'HOST'
          AND u."suspendedAt" IS NULL AND u."deletedAt" IS NULL AND u."anonymizedAt" IS NULL
        JOIN "Attendance" a ON a."eventId" = e."id" AND a."status" = 'PRESENT'
        JOIN "EventDay" d ON d."id" = a."dayId" AND d."eventId" = e."id"
        JOIN "Registration" r ON r."eventId" = e."id" AND r."participantId" = a."participantId" AND r."status" = 'GOING'
        JOIN "registration_day" rd ON rd."registrationId" = r."id" AND rd."dayId" = a."dayId"
        WHERE e."status" = 'COMPLETED' AND e."visibility" = 'public' AND e."publicPageEnabled" = true ${dateFilter}
      )
      SELECT COUNT(DISTINCT ep."createdById")::int AS total
      FROM event_participants ep JOIN "OrganizerProfile" op ON op."userId" = ep."createdById"
      WHERE true ${searchFilter}
    `),
  ]);
  const ids = rows.map(({ profileId }) => profileId);
  const lifetimeMetrics = await organizerMetricsForUsers(rows.map(({ userId }) => userId));
  await persistOrganizerAchievementMetrics(ids);
  const unlocks = ids.length ? await db.organizerAchievement.findMany({ where: { organizerProfileId: { in: ids } }, select: { organizerProfileId: true, key: true, unlockedAt: true } }) : [];
  const unlockMap = new Map<string, Date>();
  const metricsByProfile = new Map(lifetimeMetrics.map(({ profileId, metrics }) => [profileId, metrics]));
  for (const record of unlocks) unlockMap.set(`${record.organizerProfileId}:${record.key}`, record.unlockedAt);
  return {
    page: currentPage,
    pageSize: PAGE_SIZE,
    total: counts[0]?.total ?? 0,
    items: rows.map((row) => {
      const metrics = organizerMetrics(row);
      return {
        rank: row.rank,
        displayName: row.displayName,
        slug: row.slug,
        image: safeAvatarUrl(row.image),
        score: metrics.score,
        qualifyingEvents: metrics.qualifyingEvents,
        uniqueParticipants: metrics.uniqueParticipants,
        attendeeVisits: metrics.attendeeVisits,
        attendanceRate: metrics.eligibleRegistrations > 0 ? metrics.attendanceRate : null,
        eligibleRegistrations: metrics.eligibleRegistrations,
        achievements: currentAchievements("ORGANIZER", metricsByProfile.get(row.profileId) ?? metrics).map((achievement) => ({
          ...achievement,
          unlockedAt: unlockMap.get(`${row.profileId}:${achievement.key}`) ?? null,
        })),
      };
    }),
  };
}

export async function getEventLeaderboard(input: { period: LeaderboardPeriod; page?: number; search?: string }) {
  const range = bounds(input.period);
  const currentPage = pageNumber(input.page ?? 1);
  const offset = (currentPage - 1) * PAGE_SIZE;
  const search = searchTerm(input.search);
  const dateFilter = range
    ? Prisma.sql`AND COALESCE(e."completedAt", e."date") >= ${range.start} AND COALESCE(e."completedAt", e."date") < ${range.end}`
    : Prisma.empty;
  const searchFilter = search
    ? Prisma.sql`AND (e."name" ILIKE ${`%${search}%`} OR op."displayName" ILIKE ${`%${search}%`})`
    : Prisma.empty;
  const [rows, counts] = await Promise.all([
    db.$queryRaw<Array<{
      eventId: string;
      eventName: string;
      eventSlug: string;
      eventDate: Date;
      organizerName: string;
      organizerSlug: string;
      attendeeCount: number;
      eligibleRegistrations: number;
      attendedRegistrations: number;
      attendanceRate: number | null;
      rank: number;
    }>>(Prisma.sql`
      WITH event_participants AS (
        SELECT DISTINCT e."id" AS "eventId", e."name" AS "eventName", e."slug" AS "eventSlug", e."date" AS "eventDate",
          op."displayName" AS "organizerName", op."slug" AS "organizerSlug", a."participantId"
        FROM "Event" e
        JOIN "user" u ON u."id" = e."createdById" AND u."role" = 'HOST'
          AND u."suspendedAt" IS NULL AND u."deletedAt" IS NULL AND u."anonymizedAt" IS NULL
        JOIN "OrganizerProfile" op ON op."userId" = u."id"
        JOIN "Attendance" a ON a."eventId" = e."id" AND a."status" = 'PRESENT'
        JOIN "EventDay" d ON d."id" = a."dayId" AND d."eventId" = e."id"
        JOIN "Registration" r ON r."eventId" = e."id" AND r."participantId" = a."participantId" AND r."status" = 'GOING'
        JOIN "registration_day" rd ON rd."registrationId" = r."id" AND rd."dayId" = a."dayId"
        WHERE e."status" = 'COMPLETED' AND e."visibility" = 'public' AND e."publicPageEnabled" = true ${dateFilter} ${searchFilter}
      ), eligible_registrations AS (
        SELECT r."eventId", r."participantId",
          EXISTS (
            SELECT 1 FROM "Attendance" a
            JOIN "EventDay" d ON d."id" = a."dayId" AND d."eventId" = a."eventId"
            JOIN "registration_day" rd ON rd."registrationId" = r."id" AND rd."dayId" = a."dayId"
            WHERE a."eventId" = r."eventId" AND a."participantId" = r."participantId" AND a."status" = 'PRESENT'
          ) AS "attended"
        FROM "Registration" r
        JOIN "Event" e ON e."id" = r."eventId" AND e."status" = 'COMPLETED'
        WHERE r."attendanceEligibleAt" IS NOT NULL AND e."visibility" = 'public' AND e."publicPageEnabled" = true ${dateFilter}
      ), event_quality AS (
        SELECT "eventId", COUNT(*)::int AS "eligibleRegistrations",
          COUNT(*) FILTER (WHERE "attended")::int AS "attendedRegistrations"
        FROM eligible_registrations GROUP BY "eventId"
      ), totals AS (
        SELECT ep."eventId", ep."eventName", ep."eventSlug", ep."eventDate", ep."organizerName", ep."organizerSlug",
          COUNT(DISTINCT ep."participantId")::int AS "attendeeCount",
          COALESCE(q."eligibleRegistrations", 0)::int AS "eligibleRegistrations",
          COALESCE(q."attendedRegistrations", 0)::int AS "attendedRegistrations",
          CASE WHEN COALESCE(q."eligibleRegistrations", 0) > 0
            THEN q."attendedRegistrations"::double precision / q."eligibleRegistrations"
            ELSE NULL END AS "attendanceRate"
        FROM event_participants ep LEFT JOIN event_quality q ON q."eventId" = ep."eventId"
        GROUP BY ep."eventId", ep."eventName", ep."eventSlug", ep."eventDate", ep."organizerName", ep."organizerSlug",
          q."eligibleRegistrations", q."attendedRegistrations"
      )
      SELECT *, ROW_NUMBER() OVER (ORDER BY "attendeeCount" DESC, "eventDate" DESC, "eventId")::int AS "rank"
      FROM totals ORDER BY "attendeeCount" DESC, "eventDate" DESC, "eventId"
      LIMIT ${PAGE_SIZE} OFFSET ${offset}
    `),
    db.$queryRaw<Array<{ total: number }>>(Prisma.sql`
      SELECT COUNT(*)::int AS total FROM (
        SELECT e."id"
        FROM "Event" e
        JOIN "user" u ON u."id" = e."createdById" AND u."role" = 'HOST'
          AND u."suspendedAt" IS NULL AND u."deletedAt" IS NULL AND u."anonymizedAt" IS NULL
        JOIN "OrganizerProfile" op ON op."userId" = u."id"
        JOIN "Attendance" a ON a."eventId" = e."id" AND a."status" = 'PRESENT'
        JOIN "EventDay" d ON d."id" = a."dayId" AND d."eventId" = e."id"
        JOIN "Registration" r ON r."eventId" = e."id" AND r."participantId" = a."participantId" AND r."status" = 'GOING'
        JOIN "registration_day" rd ON rd."registrationId" = r."id" AND rd."dayId" = a."dayId"
        WHERE e."status" = 'COMPLETED' AND e."visibility" = 'public' AND e."publicPageEnabled" = true ${dateFilter} ${searchFilter}
        GROUP BY e."id"
      ) events
    `),
  ]);
  return {
    page: currentPage,
    pageSize: PAGE_SIZE,
    total: counts[0]?.total ?? 0,
    items: rows,
  };
}
