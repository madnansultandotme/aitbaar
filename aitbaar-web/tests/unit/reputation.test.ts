import { describe, expect, it } from "vitest";
import {
  ACHIEVEMENTS,
  evaluateAchievements,
  organizerMetrics,
  participantMetrics,
} from "@/lib/reputation/scoring";

describe("participant reputation", () => {
  it("scores distinct attended events, organizer diversity and sustained activity", () => {
    expect(participantMetrics({ eventsAttended: 10, organizerCount: 4, activeMonths: 3 }).score).toBe(126);
  });

  it("caps diversity and active-month bonuses while attendance remains the main signal", () => {
    expect(participantMetrics({ eventsAttended: 1, organizerCount: 50, activeMonths: 24 }).score).toBe(10 + 100 + 24);
  });

  it("awards attendance milestones once the real metrics reach their thresholds", () => {
    const keys = evaluateAchievements("PARTICIPANT", participantMetrics({ eventsAttended: 25, organizerCount: 5, activeMonths: 12 })).map(({ key }) => key);
    expect(keys).toContain("FIRST_FOOTPRINT");
    expect(keys).toContain("THE_REGULAR");
    expect(keys).toContain("ALWAYS_PRESENT");
    expect(keys).toContain("COMMUNITY_VOYAGER");
    expect(keys).toContain("CIRCLE_OF_25");
    expect(keys).toContain("THE_CONSTANT");
    expect(keys).not.toContain("EVENT_EXPLORER");
  });

  it("rewards category diversity and only unlocks reliability at the defined threshold", () => {
    const diverse = participantMetrics({
      eventsAttended: 5, organizerCount: 2, activeMonths: 2, categoryCount: 5,
      eligibleEvents: 20, attendedEligibleEvents: 19,
    });
    expect(diverse.score).toBe(5 * 10 + 2 * 5 + 2 * 2 + 5 * 2);
    expect(diverse.attendanceRate).toBe(0.95);
    const keys = evaluateAchievements("PARTICIPANT", diverse).map(({ key }) => key);
    expect(keys).toContain("EVENT_EXPLORER");
    expect(keys).toContain("EVERY_SEAT_COUNTS");

    const belowThreshold = participantMetrics({
      eventsAttended: 10, organizerCount: 2, activeMonths: 3,
      eligibleEvents: 10, attendedEligibleEvents: 9,
    });
    expect(evaluateAchievements("PARTICIPANT", belowThreshold).map(({ key }) => key)).not.toContain("EVERY_SEAT_COUNTS");
  });

  it("does not infer a reliability rate without a finalized denominator", () => {
    const metrics = participantMetrics({ eventsAttended: 10, organizerCount: 2, activeMonths: 3 });
    expect(metrics.eligibleEvents).toBe(0);
    expect(metrics.attendanceRate).toBe(0);
    expect(evaluateAchievements("PARTICIPANT", metrics).map(({ key }) => key)).not.toContain("EVERY_SEAT_COUNTS");
  });
});

describe("organizer impact", () => {
  it("rewards unique and repeat participants more than event volume", () => {
    const lowImpact = organizerMetrics({ qualifyingEvents: 10, uniqueParticipants: 10, attendeeVisits: 10, repeatParticipants: 0, activeMonths: 1 });
    const communityImpact = organizerMetrics({ qualifyingEvents: 2, uniqueParticipants: 100, attendeeVisits: 140, repeatParticipants: 20, activeMonths: 2 });
    expect(communityImpact.score).toBeGreaterThan(lowImpact.score);
  });

  it("caps event-count contribution and unlocks only supported metrics", () => {
    const metric = organizerMetrics({ qualifyingEvents: 100, uniqueParticipants: 100, attendeeVisits: 200, repeatParticipants: 50, activeMonths: 12 });
    expect(metric.score).toBe(2 * 100 + 5 * 50 + 5 * 10);
    const keys = evaluateAchievements("ORGANIZER", metric).map(({ key }) => key);
    expect(keys).toContain("FIRST_GATHERING");
    expect(keys).toContain("COMMUNITY_SPARK");
    expect(keys).toContain("LEGACY_BUILDER");
    expect(keys).not.toContain("TRUSTED_HOST");
    expect(keys).not.toContain("FULL_HOUSE");
  });

  it("adds a bounded quality bonus and awards host reliability badges only from finalized rosters", () => {
    const trusted = organizerMetrics({
      qualifyingEvents: 3, uniqueParticipants: 30, attendeeVisits: 45,
      repeatParticipants: 10, activeMonths: 3, eligibleRegistrations: 30,
      attendedRegistrations: 27, highAttendanceEvents: 3,
    });
    expect(trusted.attendanceRate).toBe(0.9);
    expect(trusted.score).toBe(2 * 30 + 5 * 10 + 5 * 3 + 90);
    const keys = evaluateAchievements("ORGANIZER", trusted).map(({ key }) => key);
    expect(keys).toContain("TRUSTED_HOST");
    expect(keys).toContain("FULL_HOUSE");
    expect(keys).not.toContain("PEOPLES_CHOICE");

    const popular = organizerMetrics({
      qualifyingEvents: 5, uniqueParticipants: 100, attendeeVisits: 150,
      repeatParticipants: 25, activeMonths: 5,
    });
    expect(evaluateAchievements("ORGANIZER", popular).map(({ key }) => key)).toContain("PEOPLES_CHOICE");

    const insufficientRepeatParticipation = organizerMetrics({
      qualifyingEvents: 5, uniqueParticipants: 100, attendeeVisits: 100,
      repeatParticipants: 24, activeMonths: 5,
    });
    expect(evaluateAchievements("ORGANIZER", insufficientRepeatParticipation).map(({ key }) => key)).not.toContain("PEOPLES_CHOICE");

    const untracked = organizerMetrics({
      qualifyingEvents: 3, uniqueParticipants: 30, attendeeVisits: 45,
      repeatParticipants: 10, activeMonths: 3,
    });
    expect(untracked.score).toBe(2 * 30 + 5 * 10 + 5 * 3);
    expect(evaluateAchievements("ORGANIZER", untracked).map(({ key }) => key)).not.toContain("TRUSTED_HOST");
  });
});

describe("achievement definitions", () => {
  it("keeps keys unique across participant and organizer scopes", () => {
    expect(new Set(ACHIEVEMENTS.map(({ key }) => key)).size).toBe(ACHIEVEMENTS.length);
  });
});
