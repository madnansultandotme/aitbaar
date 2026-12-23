import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db/client";
import { deleteAuditLogs } from "../helpers/cleanup";
import { AppError } from "@/lib/errors";
import type { Actor } from "@/lib/auth/access";
import { createEvent, getDashboardSummary, listEvents } from "@/server/services/event.service";
import { getPlatformSummary, listOrganizers } from "@/server/services/organizer.service";

const run = `org${Date.now().toString(36)}`;
let admin: Actor;
let alice: Actor;
let bob: Actor;
const ids: string[] = [];

async function makeUser(name: string, role: "ADMIN" | "HOST"): Promise<Actor> {
  const id = `${run}-${name}`;
  const u = await db.user.create({ data: { id, name: `${name} ${run}`, email: `${name}.${run}@aitbaar-test.example`, role, emailVerified: true } });
  ids.push(u.id);
  return { id: u.id, name: u.name, email: u.email, role: u.role };
}

beforeAll(async () => {
  admin = await makeUser("admin", "ADMIN");
  alice = await makeUser("alice", "HOST");
  bob = await makeUser("bob", "HOST");
  await createEvent(alice, { name: `Alice Event ${run}`, date: "2026-12-01" });
  await createEvent(bob, { name: `Bob Event ${run}`, date: "2026-12-02" });
});

afterAll(async () => {
  const events = await db.event.findMany({ where: { createdById: { in: ids } }, select: { id: true } });
  const eventIds = events.map((e) => e.id);
  await deleteAuditLogs({ where: { OR: [{ userId: { in: ids } }, { entityId: { in: eventIds } }] } });
  await db.event.deleteMany({ where: { id: { in: eventIds } } });
  await db.user.deleteMany({ where: { id: { in: ids } } });
  await db.$disconnect();
});

describe("organizer and platform admin boundaries", () => {
  it("organizers only see their own events", async () => {
    const a = await listEvents(alice, { q: run });
    expect(a.events.map((e) => e.name)).toEqual([`Alice Event ${run}`]);
    const dash = await getDashboardSummary(bob);
    expect(dash.recent.every((e) => e.createdById === bob.id)).toBe(true);
  });

  it("the platform admin sees every organizer's events", async () => {
    const all = await listEvents(admin, { q: run });
    expect(all.events.map((e) => e.name).sort()).toEqual([`Alice Event ${run}`, `Bob Event ${run}`]);
  });

  it("platform summary and organizer list are admin-only", async () => {
    await expect(getPlatformSummary(alice)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(listOrganizers(bob)).rejects.toBeInstanceOf(AppError);

    const summary = await getPlatformSummary(admin);
    expect(summary.organizers).toBeGreaterThanOrEqual(2);
    const list = await listOrganizers(admin, { q: run });
    expect(list.items.map((o) => o.name).sort()).toEqual([`alice ${run}`, `bob ${run}`]);
    expect(list.items.every((o) => o._count.events === 1)).toBe(true);
    // Admins are not listed as organizers.
    expect(list.items.some((o) => o.id === admin.id)).toBe(false);
  });
});
