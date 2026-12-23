import { db, type DbClient } from "@/lib/db/client";
import { AppError } from "@/lib/errors";
import { DEFAULT_TICKET_NAME } from "@/lib/registration/tickets";

/**
 * The ticket type CSV imports go to: the first visible ticket by position, else the first ticket.
 * Creates a "Standard" ticket if an event somehow has none (every event normally gets one on creation).
 */
export async function defaultTicketTypeId(eventId: string, client: DbClient = db): Promise<string> {
  const tickets = await client.ticketType.findMany({
    where: { eventId },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    select: { id: true, hiddenAt: true },
  });
  const visible = tickets.find((t) => !t.hiddenAt) ?? tickets[0];
  if (visible) return visible.id;
  const event = await client.event.findUnique({ where: { id: eventId }, select: { id: true } });
  if (!event) throw new AppError("NOT_FOUND", "Event not found.");
  const created = await client.ticketType.create({ data: { eventId, name: DEFAULT_TICKET_NAME, position: 0 } });
  return created.id;
}
