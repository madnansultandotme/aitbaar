import { db } from "@/lib/db/client";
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
    const { speakerIds, ...sessionData } = input;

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
