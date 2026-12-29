export type AchievementScope = "PARTICIPANT" | "ORGANIZER";
export type AchievementTier = "FOUNDATION" | "COMMUNITY" | "DISTINCTION" | "LEGACY";

export interface AchievementDefinition {
  key: string;
  name: string;
  description: string;
  scope: AchievementScope;
  tier: AchievementTier;
  icon: string;
  order: number;
  qualifies: (metrics: ParticipantMetrics | OrganizerMetrics) => boolean;
}

export interface ParticipantMetrics {
  eventsAttended: number;
  organizerCount: number;
  activeMonths: number;
  categoryCount: number;
  eligibleEvents: number;
  attendedEligibleEvents: number;
  attendanceRate: number;
  score: number;
}

export interface OrganizerMetrics {
  qualifyingEvents: number;
  uniqueParticipants: number;
  attendeeVisits: number;
  repeatParticipants: number;
  activeMonths: number;
  eligibleRegistrations: number;
  attendedRegistrations: number;
  attendanceRate: number;
  highAttendanceEvents: number;
  score: number;
}

type ParticipantMetricInput = Pick<ParticipantMetrics, "eventsAttended" | "organizerCount" | "activeMonths"> &
  Partial<Pick<ParticipantMetrics, "categoryCount" | "eligibleEvents" | "attendedEligibleEvents">>;
type OrganizerMetricInput = Pick<OrganizerMetrics, "qualifyingEvents" | "uniqueParticipants" | "attendeeVisits" | "repeatParticipants" | "activeMonths"> &
  Partial<Pick<OrganizerMetrics, "eligibleRegistrations" | "attendedRegistrations" | "highAttendanceEvents">>;

/**
 * Participant score: 10 points per distinct event attended, 5 per distinct organizer
 * (capped at 20), 2 per active calendar month (capped at 12), and 2 per distinct
 * non-OTHER category (capped at 5). Attendance reliability unlocks a badge but is
 * not a score multiplier. Check-in days, registrations and certificates add no points.
 */
export function participantReputationScore(input: Pick<ParticipantMetrics, "eventsAttended" | "organizerCount" | "activeMonths"> & { categoryCount?: number }): number {
  return input.eventsAttended * 10 + Math.min(input.organizerCount, 20) * 5
    + Math.min(input.activeMonths, 12) * 2 + Math.min(input.categoryCount ?? 0, 5) * 2;
}

/**
 * Organizer impact: 2 per distinct participant reached (capped at 1,000), 5 per
 * participant who attended more than one qualifying event (capped at 100), 5 per
 * completed public event with valid attendance (capped at 10), plus a maximum 100
 * point quality bonus equal to the verified attendance rate across finalized events.
 * The rate bonus is zero until a denominator has been captured at completion.
 */
export function organizerImpactScore(input: Pick<OrganizerMetrics, "uniqueParticipants" | "repeatParticipants" | "qualifyingEvents"> & { attendanceRate?: number; eligibleRegistrations?: number }): number {
  const qualityBonus = (input.eligibleRegistrations ?? 0) > 0 ? Math.round((input.attendanceRate ?? 0) * 100) : 0;
  return Math.min(input.uniqueParticipants, 1_000) * 2
    + Math.min(input.repeatParticipants, 100) * 5
    + Math.min(input.qualifyingEvents, 10) * 5
    + qualityBonus;
}

export const ACHIEVEMENTS: AchievementDefinition[] = [
  {
    key: "FIRST_FOOTPRINT", name: "First Footprint", description: "Attend your first qualifying event.",
    scope: "PARTICIPANT", tier: "FOUNDATION", icon: "footprints", order: 10,
    qualifies: (m) => "eventsAttended" in m && m.eventsAttended >= 1,
  },
  {
    key: "THE_REGULAR", name: "The Regular", description: "Attend 5 distinct events.",
    scope: "PARTICIPANT", tier: "FOUNDATION", icon: "calendar-check", order: 20,
    qualifies: (m) => "eventsAttended" in m && m.eventsAttended >= 5,
  },
  {
    key: "ALWAYS_PRESENT", name: "Always Present", description: "Attend 10 distinct events.",
    scope: "PARTICIPANT", tier: "COMMUNITY", icon: "check-circle", order: 30,
    qualifies: (m) => "eventsAttended" in m && m.eventsAttended >= 10,
  },
  {
    key: "COMMUNITY_VOYAGER", name: "Community Voyager", description: "Attend events hosted by 5 different organizers.",
    scope: "PARTICIPANT", tier: "COMMUNITY", icon: "compass", order: 40,
    qualifies: (m) => "organizerCount" in m && m.organizerCount >= 5,
  },
  {
    key: "EVENT_EXPLORER", name: "Event Explorer", description: "Attend events across 5 different categories.",
    scope: "PARTICIPANT", tier: "COMMUNITY", icon: "compass", order: 45,
    qualifies: (m) => "categoryCount" in m && m.categoryCount >= 5,
  },
  {
    key: "EVERY_SEAT_COUNTS", name: "Every Seat Counts", description: "Attend at least 95% of 10 or more events where your confirmed place was finalized.",
    scope: "PARTICIPANT", tier: "DISTINCTION", icon: "check-circle", order: 47,
    qualifies: (m) => "eligibleEvents" in m && m.eligibleEvents >= 10 && m.attendanceRate >= 0.95,
  },
  {
    key: "THE_CONNECTOR", name: "The Connector", description: "Build a record across 5 organizers and 10 attended events.",
    scope: "PARTICIPANT", tier: "DISTINCTION", icon: "network", order: 50,
    qualifies: (m) => "organizerCount" in m && m.organizerCount >= 5 && m.eventsAttended >= 10,
  },
  {
    key: "CIRCLE_OF_25", name: "Circle of 25", description: "Attend 25 distinct events.",
    scope: "PARTICIPANT", tier: "DISTINCTION", icon: "users", order: 60,
    qualifies: (m) => "eventsAttended" in m && m.eventsAttended >= 25,
  },
  {
    key: "AITBAAR_ALLY", name: "Aitbaar Ally", description: "Attend 20 events across at least 3 organizers.",
    scope: "PARTICIPANT", tier: "DISTINCTION", icon: "handshake", order: 70,
    qualifies: (m) => "organizerCount" in m && m.eventsAttended >= 20 && m.organizerCount >= 3,
  },
  {
    key: "COMMUNITY_PILLAR", name: "Community Pillar", description: "Attend 50 distinct events.",
    scope: "PARTICIPANT", tier: "LEGACY", icon: "landmark", order: 80,
    qualifies: (m) => "eventsAttended" in m && m.eventsAttended >= 50,
  },
  {
    key: "THE_CONSTANT", name: "The Constant", description: "Participate in 12 different calendar months, across at least 12 events.",
    scope: "PARTICIPANT", tier: "LEGACY", icon: "clock", order: 90,
    qualifies: (m) => "activeMonths" in m && "eventsAttended" in m && m.activeMonths >= 12 && m.eventsAttended >= 12,
  },
  {
    key: "THE_BRIDGE", name: "The Bridge", description: "Attend 15 events across at least 5 organizers.",
    scope: "PARTICIPANT", tier: "LEGACY", icon: "git-branch", order: 100,
    qualifies: (m) => "organizerCount" in m && m.organizerCount >= 5 && m.eventsAttended >= 15,
  },
  {
    key: "COMMUNITY_CATALYST", name: "Community Catalyst", description: "Reach 250 participation reputation points.",
    scope: "PARTICIPANT", tier: "LEGACY", icon: "sparkles", order: 110,
    qualifies: (m) => "eventsAttended" in m && m.score >= 250,
  },
  {
    key: "AITBAAR_VANGUARD", name: "Aitbaar Vanguard", description: "Reach 1,000 participation reputation points.",
    scope: "PARTICIPANT", tier: "LEGACY", icon: "award", order: 120,
    qualifies: (m) => "eventsAttended" in m && m.score >= 1_000,
  },
  {
    key: "AITBAAR_LEGACY", name: "Aitbaar Legacy", description: "Attend 100 distinct qualifying events.",
    scope: "PARTICIPANT", tier: "LEGACY", icon: "medal", order: 130,
    qualifies: (m) => "eventsAttended" in m && m.eventsAttended >= 100,
  },
  {
    key: "FIRST_GATHERING", name: "First Gathering", description: "Complete your first qualifying public event with verified attendance.",
    scope: "ORGANIZER", tier: "FOUNDATION", icon: "calendar-check", order: 10,
    qualifies: (m) => "qualifyingEvents" in m && m.qualifyingEvents >= 1,
  },
  {
    key: "COMMUNITY_SPARK", name: "Community Spark", description: "Complete 3 qualifying public events.",
    scope: "ORGANIZER", tier: "FOUNDATION", icon: "sparkles", order: 20,
    qualifies: (m) => "qualifyingEvents" in m && m.qualifyingEvents >= 3,
  },
  {
    key: "GATHERING_MAKER", name: "Gathering Maker", description: "Complete 5 qualifying public events.",
    scope: "ORGANIZER", tier: "COMMUNITY", icon: "calendar-days", order: 30,
    qualifies: (m) => "qualifyingEvents" in m && m.qualifyingEvents >= 5,
  },
  {
    key: "COMMUNITY_BUILDER", name: "Community Builder", description: "Reach 100 distinct attendees across completed public events.",
    scope: "ORGANIZER", tier: "COMMUNITY", icon: "users", order: 40,
    qualifies: (m) => "uniqueParticipants" in m && m.uniqueParticipants >= 100,
  },
  {
    key: "CROWD_MOVER", name: "Crowd Mover", description: "Reach 500 distinct attendees across completed public events.",
    scope: "ORGANIZER", tier: "DISTINCTION", icon: "users-round", order: 50,
    qualifies: (m) => "uniqueParticipants" in m && m.uniqueParticipants >= 500,
  },
  {
    key: "IMPACT_MAKER", name: "Impact Maker", description: "Reach 1,000 distinct attendees across completed public events.",
    scope: "ORGANIZER", tier: "LEGACY", icon: "users-round", order: 60,
    qualifies: (m) => "uniqueParticipants" in m && m.uniqueParticipants >= 1_000,
  },
  {
    key: "TRUSTED_HOST", name: "Trusted Host", description: "Maintain at least 85% verified attendance across 3 or more completed events and 30 confirmed places.",
    scope: "ORGANIZER", tier: "DISTINCTION", icon: "shield-check", order: 65,
    qualifies: (m) => "eligibleRegistrations" in m && m.qualifyingEvents >= 3 && m.eligibleRegistrations >= 30 && m.attendanceRate >= 0.85,
  },
  {
    key: "FULL_HOUSE", name: "Full House", description: "Reach at least 90% verified attendance at 3 completed events, each with 10 or more confirmed places.",
    scope: "ORGANIZER", tier: "DISTINCTION", icon: "users-round", order: 67,
    qualifies: (m) => "highAttendanceEvents" in m && m.highAttendanceEvents >= 3,
  },
  {
    key: "PEOPLES_CHOICE", name: "People's Choice", description: "Build sustained participation across at least 5 qualifying events, reaching 100 distinct attendees and bringing at least 25 people back.",
    scope: "ORGANIZER", tier: "DISTINCTION", icon: "users-round", order: 68,
    qualifies: (m) => "repeatParticipants" in m && m.qualifyingEvents >= 5 && m.uniqueParticipants >= 100 && m.repeatParticipants >= 25,
  },
  {
    key: "THE_CATALYST", name: "The Catalyst", description: "Bring at least 25 people back to more than one qualifying event.",
    scope: "ORGANIZER", tier: "DISTINCTION", icon: "repeat", order: 70,
    qualifies: (m) => "repeatParticipants" in m && m.repeatParticipants >= 25 && m.qualifyingEvents >= 3,
  },
  {
    key: "COMMUNITY_ANCHOR", name: "Community Anchor", description: "Host qualifying events in 6 different calendar months, with at least 5 completed events.",
    scope: "ORGANIZER", tier: "DISTINCTION", icon: "landmark", order: 80,
    qualifies: (m) => "qualifyingEvents" in m && m.activeMonths >= 6 && m.qualifyingEvents >= 5,
  },
  {
    key: "IMPACT_ARCHITECT", name: "Impact Architect", description: "Reach 1,000 organizer impact points.",
    scope: "ORGANIZER", tier: "LEGACY", icon: "building", order: 90,
    qualifies: (m) => "qualifyingEvents" in m && m.score >= 1_000,
  },
  {
    key: "COMMUNITY_VANGUARD", name: "Community Vanguard", description: "Reach 2,000 organizer impact points.",
    scope: "ORGANIZER", tier: "LEGACY", icon: "award", order: 100,
    qualifies: (m) => "qualifyingEvents" in m && m.score >= 2_000,
  },
  {
    key: "LEGACY_BUILDER", name: "Legacy Builder", description: "Complete 10 qualifying public events over at least 12 calendar months.",
    scope: "ORGANIZER", tier: "LEGACY", icon: "medal", order: 110,
    qualifies: (m) => "qualifyingEvents" in m && m.qualifyingEvents >= 10 && m.activeMonths >= 12,
  },
];

export function evaluateAchievements(scope: AchievementScope, metrics: ParticipantMetrics | OrganizerMetrics) {
  return ACHIEVEMENTS.filter((achievement) => achievement.scope === scope && achievement.qualifies(metrics));
}

export function participantMetrics(input: ParticipantMetricInput): ParticipantMetrics {
  const categoryCount = input.categoryCount ?? 0;
  const eligibleEvents = input.eligibleEvents ?? 0;
  const attendedEligibleEvents = input.attendedEligibleEvents ?? 0;
  const attendanceRate = eligibleEvents === 0 ? 0 : attendedEligibleEvents / eligibleEvents;
  return {
    ...input,
    categoryCount,
    eligibleEvents,
    attendedEligibleEvents,
    attendanceRate,
    score: participantReputationScore({ ...input, categoryCount }),
  };
}

export function organizerMetrics(input: OrganizerMetricInput): OrganizerMetrics {
  const eligibleRegistrations = input.eligibleRegistrations ?? 0;
  const attendedRegistrations = input.attendedRegistrations ?? 0;
  const attendanceRate = eligibleRegistrations === 0 ? 0 : attendedRegistrations / eligibleRegistrations;
  const highAttendanceEvents = input.highAttendanceEvents ?? 0;
  return {
    ...input,
    eligibleRegistrations,
    attendedRegistrations,
    attendanceRate,
    highAttendanceEvents,
    score: organizerImpactScore({ ...input, eligibleRegistrations, attendanceRate }),
  };
}
