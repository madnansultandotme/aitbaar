import { db } from "@/lib/db/client";
import { AppError } from "@/lib/errors";
import type { EventSession, SessionType, Prisma } from "@/generated/prisma/client";

export interface CreateSessionInput {
  eventId: string;
  dayId: string;
  type: SessionType;
  title: string;
  description?: string;
  startTime: string; // "HH:mm"
  endTime: string; // "HH:mm"
  location?: string;
  position?: number;
  speakerIds?: string[];
}

export interface UpdateSessionInput {
  type?: SessionType;
  title?: string;
  description?: string | null;
  startTime?: string;
  endTime?: string;
  location?: string | null;
  position?: number;
  speakerIds?: string[];
}

export interface SessionWithSpeakers extends EventSession {
  speakers: Array<{
    id: string;
    sessionId: string;
    speakerId: string;
    speaker: {
      id: string;
      name: string;
      title: string | null;
      organization: string | null;
      photoUrl: string | null;
    };
  }>;
}

const CLOCK_TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

function assertTimeRange(startTime: string, endTime: string) {
  if (!CLOCK_TIME.test(startTime) || !CLOCK_TIME.test(endTime)) {
    throw new AppError("INVALID_INPUT", "Enter valid 24-hour start and end times.");
  }
  if (endTime <= startTime) {
    throw new AppError("INVALID_INPUT", "The session end time must be after its start time.");
  }
}

function assertUniqueSpeakerIds(speakerIds: string[]) {
  if (new Set(speakerIds).size !== speakerIds.length) {
    throw new AppError("INVALID_INPUT", "Choose each speaker only once.");
  }
}

export const sessionService = {
  /**
   * Get all sessions for an event, ordered by day and time.
   */
  async getEventSessions(eventId: string): Promise<SessionWithSpeakers[]> {
    return db.eventSession.findMany({
      where: { eventId },
      include: {
        speakers: {
          include: {
            speaker: {
              select: {
                id: true,
                name: true,
                title: true,
                organization: true,
                photoUrl: true,
              },
            },
          },
        },
      },
      orderBy: [{ day: { dayNumber: "asc" } }, { startTime: "asc" }],
    });
  },

  /**
   * Get all sessions for a specific day, ordered by start time.
   */
  async getDaySessions(dayId: string): Promise<SessionWithSpeakers[]> {
    return db.eventSession.findMany({
      where: { dayId },
      include: {
        speakers: {
          include: {
            speaker: {
              select: {
                id: true,
                name: true,
                title: true,
                organization: true,
                photoUrl: true,
              },
            },
          },
        },
      },
      orderBy: { startTime: "asc" },
    });
  },

  /**
   * Get a single session by ID with speakers.
   */
  async getSessionById(id: string): Promise<SessionWithSpeakers | null> {
    return db.eventSession.findUnique({
      where: { id },
      include: {
        speakers: {
          include: {
            speaker: {
              select: {
                id: true,
                name: true,
                title: true,
                organization: true,
                photoUrl: true,
              },
            },
          },
        },
      },
    });
  },

  /**
   * Create a new session with optional speaker assignments.
   */
  async createSession(input: CreateSessionInput): Promise<SessionWithSpeakers> {
    const { speakerIds = [], ...sessionData } = input;
    assertTimeRange(input.startTime, input.endTime);
    assertUniqueSpeakerIds(speakerIds);

    const day = await db.eventDay.findFirst({ where: { id: input.dayId, eventId: input.eventId }, select: { id: true } });
    if (!day) throw new AppError("INVALID_INPUT", "Choose a day from this event.");
    if (speakerIds.length > 0) {
      const speakerCount = await db.speaker.count({ where: { eventId: input.eventId, id: { in: speakerIds } } });
      if (speakerCount !== speakerIds.length) throw new AppError("INVALID_INPUT", "Choose speakers from this event.");
    }

    // If no position provided, append to end of day
    if (sessionData.position === undefined) {
      const maxPosition = await db.eventSession.aggregate({
        where: { dayId: input.dayId },
        _max: { position: true },
      });
      sessionData.position = (maxPosition._max.position ?? -1) + 1;
    }

    return db.eventSession.create({
      data: {
        ...sessionData,
        speakers: speakerIds?.length
          ? {
              create: speakerIds.map((speakerId) => ({
                speakerId,
              })),
            }
          : undefined,
      },
      include: {
        speakers: {
          include: {
            speaker: {
              select: {
                id: true,
                name: true,
                title: true,
                organization: true,
                photoUrl: true,
              },
            },
          },
        },
      },
    });
  },

  /**
   * Update a session and optionally replace speaker assignments.
   */
  async updateSession(
    id: string,
    input: UpdateSessionInput
  ): Promise<SessionWithSpeakers> {
    const { speakerIds, ...sessionData } = input;

    return db.$transaction(async (tx: Prisma.TransactionClient) => {
      // Update session data
      const current = await tx.eventSession.findUnique({
        where: { id },
        select: { eventId: true, startTime: true, endTime: true },
      });
      if (!current) throw new AppError("NOT_FOUND", "Session not found.");
      assertTimeRange(input.startTime ?? current.startTime, input.endTime ?? current.endTime);
      if (speakerIds !== undefined) {
        assertUniqueSpeakerIds(speakerIds);
        if (speakerIds.length > 0) {
          const speakerCount = await tx.speaker.count({ where: { eventId: current.eventId, id: { in: speakerIds } } });
          if (speakerCount !== speakerIds.length) throw new AppError("INVALID_INPUT", "Choose speakers from this event.");
        }
      }

      await tx.eventSession.update({
        where: { id },
        data: sessionData,
      });

      // Replace speaker assignments if provided
      if (speakerIds !== undefined) {
        await tx.sessionSpeaker.deleteMany({
          where: { sessionId: id },
        });

        if (speakerIds.length > 0) {
          await tx.sessionSpeaker.createMany({
            data: speakerIds.map((speakerId) => ({
              sessionId: id,
              speakerId,
            })),
          });
        }
      }

      // Return updated session with speakers
      return tx.eventSession.findUniqueOrThrow({
        where: { id },
        include: {
          speakers: {
            include: {
              speaker: {
                select: {
                  id: true,
                  name: true,
                  title: true,
                  organization: true,
                  photoUrl: true,
                },
              },
            },
          },
        },
      });
    });
  },

  /**
   * Delete a session and its speaker assignments.
   */
  async deleteSession(id: string): Promise<void> {
    await db.eventSession.delete({
      where: { id },
    });
  },

  /**
   * Reorder sessions within a day.
   */
  async reorderSessions(dayId: string, sessionIds: string[]): Promise<void> {
    await db.$transaction(
      sessionIds.map((id, index) =>
        db.eventSession.update({
          where: { id, dayId },
          data: { position: index },
        })
      )
    );
  },

  /**
   * Get sessions by speaker ID.
   */
  async getSpeakerSessions(speakerId: string): Promise<SessionWithSpeakers[]> {
    return db.eventSession.findMany({
      where: {
        speakers: {
          some: { speakerId },
        },
      },
      include: {
        speakers: {
          include: {
            speaker: {
              select: {
                id: true,
                name: true,
                title: true,
                organization: true,
                photoUrl: true,
              },
            },
          },
        },
      },
      orderBy: [{ day: { dayNumber: "asc" } }, { startTime: "asc" }],
    });
  },
};
