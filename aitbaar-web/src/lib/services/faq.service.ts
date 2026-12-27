import { db } from "@/lib/db/client";
import type { EventFAQ } from "@/generated/prisma/client";

export interface CreateFAQInput {
  eventId: string;
  question: string;
  answer: string;
  position?: number;
}

export interface UpdateFAQInput {
  question?: string;
  answer?: string;
  position?: number;
}

export const faqService = {
  /**
   * Get all FAQs for an event, ordered by position.
   */
  async getEventFAQs(eventId: string): Promise<EventFAQ[]> {
    return db.eventFAQ.findMany({
      where: { eventId },
      orderBy: { position: "asc" },
    });
  },

  /**
   * Get a single FAQ by ID.
   */
  async getFAQById(id: string): Promise<EventFAQ | null> {
    return db.eventFAQ.findUnique({
      where: { id },
    });
  },

  /**
   * Create a new FAQ.
   */
  async createFAQ(input: CreateFAQInput): Promise<EventFAQ> {
    // If no position provided, append to end
    if (input.position === undefined) {
      const maxPosition = await db.eventFAQ.aggregate({
        where: { eventId: input.eventId },
        _max: { position: true },
      });
      input.position = (maxPosition._max.position ?? -1) + 1;
    }

    return db.eventFAQ.create({
      data: input,
    });
  },

  /**
   * Update a FAQ.
   */
  async updateFAQ(id: string, input: UpdateFAQInput): Promise<EventFAQ> {
    return db.eventFAQ.update({
      where: { id },
      data: input,
    });
  },

  /**
   * Delete a FAQ.
   */
  async deleteFAQ(id: string): Promise<void> {
    await db.eventFAQ.delete({
      where: { id },
    });
  },

  /**
   * Reorder FAQs for an event.
   */
  async reorderFAQs(eventId: string, faqIds: string[]): Promise<void> {
    await db.$transaction(
      faqIds.map((id, index) =>
        db.eventFAQ.update({
          where: { id, eventId },
          data: { position: index },
        })
      )
    );
  },
};
