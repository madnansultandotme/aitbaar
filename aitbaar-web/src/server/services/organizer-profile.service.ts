import { db } from "@/lib/db/client";
import { AppError } from "@/lib/errors";
import { generateToken } from "@/lib/security/tokens";
import type { Actor } from "@/lib/auth/access";
import { PUBLIC_EVENT_STATUSES } from "@/lib/public-pages";
import { isOwnerInactive, OWNER_STATE_SELECT } from "@/lib/auth/account-state";
import { safeAvatarUrl } from "@/lib/avatar";
import { deriveOrganizerSlug, organizerProfileSchema } from "@/lib/validation/organizer";
import { writeAudit } from "./audit.service";
import { getPublicRegistration } from "./registration.service";
import { getOrganizerReputation } from "./reputation.service";
import { Prisma } from "@/generated/prisma/client";

const isUnique = (e: unknown, field?: string) =>
  e instanceof Prisma.PrismaClientKnownRequestError &&
  e.code === "P2002" &&
  (!field || JSON.stringify(e.meta?.target ?? e.meta ?? "").includes(field));

/**
 * Returns the user's public profile, creating it on first use. Safe under concurrency:
 * userId and slug are unique, so a lost race re-reads the winner's row or retries with a new suffix.
 */
export async function ensureOrganizerProfile(user: { id: string; name: string }) {
  const existing = await db.organizerProfile.findUnique({ where: { userId: user.id } });
  if (existing) return existing;

  const base = deriveOrganizerSlug(user.name);
  for (let attempt = 0; attempt < 6; attempt++) {
    const slug = attempt === 0 ? base : `${base.slice(0, 33)}-${generateToken(4).toLowerCase()}`;
    try {
      return await db.organizerProfile.create({
        data: { userId: user.id, slug, displayName: user.name.trim().slice(0, 80) || "Organizer" },
      });
    } catch (e) {
      if (isUnique(e, "userId")) {
        const winner = await db.organizerProfile.findUnique({ where: { userId: user.id } });
        if (winner) return winner;
      }
      if (isUnique(e)) continue; // slug taken: try another suffix
      throw e;
    }
  }
  throw new AppError("CONFLICT", "Could not create your public page. Please try again.");
}

export async function getOwnProfile(actor: Actor) {
  return ensureOrganizerProfile(actor);
}

export async function updateOwnProfile(actor: Actor, raw: unknown) {
  const parsed = organizerProfileSchema.safeParse(raw);
  if (!parsed.success) {
    throw new AppError("INVALID_INPUT", parsed.error.issues[0]?.message ?? "Check the details and try again.");
  }
  const input = parsed.data;
  const current = await ensureOrganizerProfile(actor);

  try {
    return await db.$transaction(async (tx) => {
      const updated = await tx.organizerProfile.update({
        where: { id: current.id },
        data: {
          displayName: input.displayName,
          slug: input.slug,
          bio: input.bio,
          website: input.website,
          location: input.location,
          jobTitle: input.jobTitle,
          secondaryRole: input.secondaryRole,
        },
      });
      await writeAudit(
        {
          userId: actor.id,
          action: "ORGANIZER_PROFILE_UPDATED",
          entityType: "OrganizerProfile",
          entityId: current.id,
          metadata: { slugFrom: current.slug, slugTo: updated.slug },
        },
        tx,
      );
      return updated;
    });
  } catch (e) {
    if (isUnique(e, "slug")) throw new AppError("CONFLICT", "That address is already taken. Choose another one.");
    throw e;
  }
}

// ───────── Public reads. Explicit field lists: nothing private can leak into public pages. ─────────

/**
 * Everything a public page may show about an event. An explicit list, so nothing private (the check-in
 * tokens on the event and on each day, who registered, ...) can leak. Days expose only their schedule.
 */
const PUBLIC_EVENT_FIELDS = {
  id: true,
  name: true,
  slug: true,
  description: true,
  date: true,
  startTime: true,
  endTime: true,
  location: true,
  category: true,
  status: true,
  attendanceStatus: true,
  certificateEnabled: true,
  completionEnabled: true,
  days: {
    orderBy: { dayNumber: "asc" },
    select: { dayNumber: true, label: true, date: true, startTime: true, endTime: true, attendanceStatus: true },
  },
} as const satisfies Prisma.EventSelect;

/** Adds the schedule's first and last date, which public pages use for ranges and "today" checks. */
function withSchedule<T extends { date: Date; days: { date: Date }[] }>(event: T) {
  const first = event.days[0]?.date ?? event.date;
  const last = event.days[event.days.length - 1]?.date ?? first;
  return { ...event, startDate: first, endDate: last, totalDays: Math.max(1, event.days.length) };
}

export async function getPublicOrganizer(slug: string) {
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) return null;
  const profile = await db.organizerProfile.findUnique({
    where: { slug },
    select: {
      slug: true,
      displayName: true,
      bio: true,
      website: true,
      location: true,
      jobTitle: true,
      secondaryRole: true,
      organizerId: true,
      isVerified: true,
      verifiedAt: true,
      createdAt: true,
      user: { select: { id: true, role: true, image: true, ...OWNER_STATE_SELECT } },
    },
  });
  if (!profile || isOwnerInactive(profile.user) || profile.user.role !== "HOST") return null;

  const events = await db.event.findMany({
    where: { createdById: profile.user.id, status: { in: PUBLIC_EVENT_STATUSES }, publicPageEnabled: true },
    orderBy: { date: "desc" },
    take: 100,
    select: PUBLIC_EVENT_FIELDS,
  });

  const [certificatesIssued, recentCertificates, reputation] = await Promise.all([
    db.certificate.count({
      where: {
        event: { createdById: profile.user.id },
        status: "GENERATED",
      },
    }),
    db.certificate.count({
      where: {
        event: { createdById: profile.user.id },
        status: "GENERATED",
        createdAt: { gte: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000) },
      },
    }),
    getOrganizerReputation(profile.user.id),
  ]);

  const activeEvents = events.filter((event) => event.status !== "CANCELLED");
  const isActive = activeEvents.length > 0 && (recentCertificates > 0 || activeEvents.some(e => PUBLIC_EVENT_STATUSES.includes(e.status)));

  const { user, ...publicProfile } = profile;
  return { 
    profile: { 
      ...publicProfile, 
      image: safeAvatarUrl(user.image),
      stats: {
        publishedEvents: activeEvents.length,
        certificatesIssued,
        isActive,
        isTrusted: profile.isVerified && isActive,
        impactScore: reputation?.metrics.score ?? 0,
        completedImpactEvents: reputation?.metrics.qualifyingEvents ?? 0,
        uniqueParticipantsReached: reputation?.metrics.uniqueParticipants ?? 0,
        attendanceRate: reputation && reputation.metrics.eligibleRegistrations > 0 ? reputation.metrics.attendanceRate : null,
        eligibleRegistrations: reputation?.metrics.eligibleRegistrations ?? 0,
      }
    },
    reputation,
    events: events.map(withSchedule) 
  };
}

export async function getPublicEvent(eventSlug: string) {
  if (!/^[a-z0-9-]{1,80}$/.test(eventSlug)) return null;
  const event = await db.event.findFirst({
    where: { slug: eventSlug, status: { in: PUBLIC_EVENT_STATUSES }, publicPageEnabled: true },
    select: {
      ...PUBLIC_EVENT_FIELDS,
      heroImage: true,
      eventLogoUrl: true,
      introVideoUrl: true,
      showStats: true,
      showSpeakers: true,
      showSchedule: true,
      showFAQ: true,
      expectedAttendees: true,
      speakers: {
        orderBy: { position: "asc" },
        select: {
          id: true,
          name: true,
          title: true,
          organization: true,
          bio: true,
          photoUrl: true,
          linkedIn: true,
          twitter: true,
          website: true,
        },
      },
      faqs: {
        orderBy: { position: "asc" },
        select: { id: true, question: true, answer: true },
      },
      days: {
        orderBy: { dayNumber: "asc" },
        select: {
          id: true,
          dayNumber: true,
          label: true,
          date: true,
          startTime: true,
          endTime: true,
          attendanceStatus: true,
          sessions: {
            orderBy: [{ startTime: "asc" }, { position: "asc" }],
            select: {
              id: true,
              type: true,
              title: true,
              description: true,
              startTime: true,
              endTime: true,
              location: true,
              speakers: {
                select: {
                  speaker: {
                    select: { id: true, name: true, title: true, organization: true, photoUrl: true },
                  },
                },
              },
            },
          },
        },
      },
      _count: { select: { registrations: { where: { status: "GOING" } } } },
      certificateTemplateId: true,
      completionTemplateId: true,
      createdBy: {
        select: {
          ...OWNER_STATE_SELECT,
          role: true,
          image: true,
          organizerProfile: { select: { slug: true, displayName: true } },
        },
      },
    },
  });
  if (!event) return null;
  const owner = event.createdBy;
  if (isOwnerInactive(owner) || owner.role !== "HOST" || !owner.organizerProfile) return null;

  const { createdBy: _owner, certificateTemplateId, completionTemplateId, ...publicEvent } = event;
  void _owner;
  const dayCertificates = publicEvent.certificateEnabled && Boolean(certificateTemplateId);
  const completionCertificate = publicEvent.days.length > 1 && publicEvent.completionEnabled && Boolean(completionTemplateId);
  return {
    event: {
      ...withSchedule(publicEvent),
      certificatesAvailable: dayCertificates || completionCertificate,
      dayCertificates,
      completionCertificate,
      // Registration state, visible tickets and the form. Its own explicit field list (no counts or guests).
      registration: await getPublicRegistration(publicEvent.id),
    },
    organizer: { ...owner.organizerProfile, image: safeAvatarUrl(owner.image) },
  };
}
