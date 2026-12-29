import type { EventCategory } from "@/generated/prisma/client";

export const EVENT_CATEGORY_VALUES = [
  "TECHNOLOGY",
  "BUSINESS",
  "EDUCATION",
  "ARTS_CULTURE",
  "COMMUNITY",
  "HEALTH_WELLNESS",
  "SCIENCE",
  "CAREER",
  "SOCIAL_IMPACT",
  "OTHER",
] as const satisfies readonly EventCategory[];

export const EVENT_CATEGORY_LABEL: Record<EventCategory, string> = {
  TECHNOLOGY: "Technology",
  BUSINESS: "Business",
  EDUCATION: "Education",
  ARTS_CULTURE: "Arts & culture",
  COMMUNITY: "Community",
  HEALTH_WELLNESS: "Health & wellness",
  SCIENCE: "Science",
  CAREER: "Career",
  SOCIAL_IMPACT: "Social impact",
  OTHER: "Other",
};

export const EVENT_CATEGORY_OPTIONS = Object.entries(EVENT_CATEGORY_LABEL) as [EventCategory, string][];
