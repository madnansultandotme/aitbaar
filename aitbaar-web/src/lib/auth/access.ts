import { db } from "@/lib/db/client";
import { AppError } from "@/lib/errors";
import type { Role } from "@/generated/prisma/client";

/** Framework-free actor description so services can be used (and tested) without a request. */
export interface Actor {
  id: string;
  name: string;
  email: string;
  role: Role;
  /** Set for request actors (see getCurrentUser). Services do not need it. */
  twoFactorEnabled?: boolean;
}

export function assertAdmin(actor: Actor): void {
  if (actor.role !== "ADMIN") throw new AppError("FORBIDDEN", "You do not have permission to do that.");
}

/** ADMIN can access every event; HOST only events they created. Others get NOT_FOUND. */
export async function assertEventAccess(actor: Actor, eventId: string): Promise<void> {
  const event = await db.event.findUnique({ where: { id: eventId }, select: { createdById: true } });
  if (!event || (actor.role !== "ADMIN" && event.createdById !== actor.id)) {
    throw new AppError("NOT_FOUND", "Event not found.");
  }
}

export function canManageTemplate(actor: Actor, template: { createdById: string }): boolean {
  return actor.role === "ADMIN" || template.createdById === actor.id;
}

export function assertTemplateAccess(actor: Actor, template: { createdById: string } | null): void {
  if (!template || !canManageTemplate(actor, template)) {
    throw new AppError("NOT_FOUND", "Template not found.");
  }
}
