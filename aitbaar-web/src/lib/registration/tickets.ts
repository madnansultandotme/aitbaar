import { z } from "zod";

/** The ticket every event starts with (and the one existing events were given by the migration). */
export const DEFAULT_TICKET_NAME = "Standard";
export const MAX_TICKET_TYPES = 20;
export const MAX_CAPACITY = 100_000;

/** Optional ISO date-time from a form (`datetime-local` is converted to ISO on the client). Blank = null. */
const optionalInstant = z
  .union([z.string(), z.date(), z.null()])
  .optional()
  .transform((v, ctx) => {
    if (v === null || v === undefined || (typeof v === "string" && v.trim() === "")) return null;
    const d = v instanceof Date ? v : new Date(v);
    if (Number.isNaN(d.getTime())) {
      ctx.addIssue({ code: "custom", message: "Enter a valid date and time." });
      return z.NEVER;
    }
    return d;
  });

/** Optional positive capacity. Blank = unlimited (null). */
export const capacitySchema = z
  .union([z.number(), z.string(), z.null()])
  .optional()
  .transform((v, ctx) => {
    if (v === null || v === undefined || (typeof v === "string" && v.trim() === "")) return null;
    const n = typeof v === "number" ? v : Number(v);
    if (!Number.isInteger(n) || n < 1 || n > MAX_CAPACITY) {
      ctx.addIssue({ code: "custom", message: `Capacity must be a whole number from 1 to ${MAX_CAPACITY.toLocaleString("en")}.` });
      return z.NEVER;
    }
    return n;
  });

export const ticketTypeSchema = z
  .object({
    name: z.string().trim().min(1, "Give the ticket a name.").max(80, "Ticket names can be at most 80 characters."),
    description: z
      .string()
      .trim()
      .max(500, "Ticket descriptions can be at most 500 characters.")
      .optional()
      .transform((v) => (v ? v : null)),
    capacity: capacitySchema,
    salesStartAt: optionalInstant,
    salesEndAt: optionalInstant,
    requireApproval: z.boolean().default(false),
  })
  .refine((t) => !t.salesStartAt || !t.salesEndAt || t.salesEndAt > t.salesStartAt, {
    message: "Sales must end after they start.",
    path: ["salesEndAt"],
  });

export type TicketTypeInput = z.infer<typeof ticketTypeSchema>;

export type TicketAvailability = "HIDDEN" | "NOT_YET" | "ENDED" | "SOLD_OUT" | "ON_SALE";

export interface TicketRules {
  hiddenAt: Date | null;
  capacity: number | null;
  salesStartAt: Date | null;
  salesEndAt: Date | null;
}

/**
 * Whether guests can pick this ticket right now. Sales end is exclusive: at the exact end instant the
 * ticket is no longer on sale. Only GOING guests use up a ticket's capacity.
 */
export function ticketAvailability(input: { ticket: TicketRules; goingOnTicket: number; now: Date }): TicketAvailability {
  const { ticket, goingOnTicket, now } = input;
  if (ticket.hiddenAt) return "HIDDEN";
  if (ticket.salesStartAt && now < ticket.salesStartAt) return "NOT_YET";
  if (ticket.salesEndAt && now >= ticket.salesEndAt) return "ENDED";
  if (ticket.capacity !== null && goingOnTicket >= ticket.capacity) return "SOLD_OUT";
  return "ON_SALE";
}
