import { db } from "@/lib/db/client";
import type { Speaker } from "@/generated/prisma/client";

export interface CreateSpeakerInput {
  eventId: string;
  name: string;
  title?: string;
  organization?: string;
  bio?: string;
  photoUrl?: string;
  photoKey?: string;
  linkedIn?: string;
  twitter?: string;
  website?: string;
  position?: number;
}

export interface UpdateSpeakerInput {
  name?: string;
  title?: string | null;
  organization?: string | null;
  bio?: string | null;
  photoUrl?: string | null;
  photoKey?: string | null;
  linkedIn?: string | null;
  twitter?: string | null;
  website?: string | null;
  position?: number;
}

export const speakerService = {
  /**
   * Get all speakers for an event, ordered by position.
   */
  async getEventSpeakers(eventId: string): Promise<Speaker[]> {
    return db.speaker.findMany({
      where: { eventId },
      orderBy: { position: "asc" },
    });
  },

  /**
   * Get a single speaker by ID.
   */
  async getSpeakerById(id: string): Promise<Speaker | null> {
    return db.speaker.findUnique({
      where: { id },
    });
  },

  /**
   * Create a new speaker.
   */
  async createSpeaker(input: CreateSpeakerInput): Promise<Speaker> {
    // If no position provided, append to end
    if (input.position === undefined) {
      const maxPosition = await db.speaker.aggregate({
        where: { eventId: input.eventId },
        _max: { position: true },
      });
      input.position = (maxPosition._max.position ?? -1) + 1;
    }

    return db.speaker.create({
      data: input,
    });
  },

  /**
   * Update a speaker.
   */
  async updateSpeaker(id: string, input: UpdateSpeakerInput): Promise<Speaker> {
    return db.speaker.update({
      where: { id },
      data: input,
    });
  },

  /**
   * Delete a speaker and their session assignments.
   */
  async deleteSpeaker(id: string): Promise<void> {
    await db.speaker.delete({
      where: { id },
    });
  },

  /**
   * Reorder speakers for an event.
   */
  async reorderSpeakers(eventId: string, speakerIds: string[]): Promise<void> {
    await db.$transaction(
      speakerIds.map((id, index) =>
        db.speaker.update({
          where: { id, eventId },
          data: { position: index },
        })
      )
    );
  },

  /**
   * Delete speaker photo from storage.
   */
  async deleteSpeakerPhoto(id: string): Promise<Speaker> {
    return db.speaker.update({
      where: { id },
      data: {
        photoUrl: null,
        photoKey: null,
      },
    });
  },
};
