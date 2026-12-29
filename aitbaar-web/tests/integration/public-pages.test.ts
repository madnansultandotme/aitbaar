import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db/client";
import { auth } from "@/lib/auth/auth";
import type { Actor } from "@/lib/auth/access";
import { AppError } from "@/lib/errors";
import { clearTestAuthRateLimits, deleteAuditLogs } from "../helpers/cleanup";
import { createEvent, transitionEvent } from "@/server/services/event.service";
import { importParticipants } from "@/server/services/participant.service";
import { getEventForAttendance, markAttendance, openAttendance } from "@/server/services/attendance.service";
import {
  ensureOrganizerProfile,
  getOwnProfile,
  getPublicEvent,
  getPublicOrganizer,
  updateOwnProfile,
} from "@/server/services/organizer-profile.service";
import {
  getAdminEventDetail,
  getOrganizerDetail,
  getPlatformSummary,
  listAllEvents,
  listOrganizers,
  reactivateOrganizer,
  suspendOrganizer,
} from "@/server/services/organizer.service";

const run = `pp${Date.now().toString(36)}`;
const PASSWORD = "correct-horse-battery";
const emailOf = (n: string) => `${n}.${run}@aitbaar-test.example`;
const userIds: string[] = [];
let n = 0;
const ip = () => `pp-${run}-${n++}`;

let admin: Actor;
let alice: Actor;
let bob: Actor;
const eventIds: Record<string, string> = {};
const tokens: Record<string, string> = {};

async function makeUser(name: string, role: "ADMIN" | "HOST", displayName = `${name} ${run}`): Promise<Actor> {
  const u = await db.user.create({ data: { id: `${run}-${name}`, name: displayName, email: emailOf(name), role, emailVerified: true } });
  userIds.push(u.id);
  return { id: u.id, name: u.name, email: u.email, role: u.role };
}

async function code(e: Promise<unknown>) {
  return e.then(
    () => null,
    (err: unknown) => (err instanceof AppError ? err.code : "OTHER"),
  );
}

beforeAll(async () => {
  admin = await makeUser("admin", "ADMIN");
  alice = await makeUser("alice", "HOST");
  bob = await makeUser("bob", "HOST");
});

afterAll(async () => {
  const events = await db.event.findMany({ where: { createdById: { in: userIds } }, select: { id: true } });
  const ids = events.map((e) => e.id);
  const participants = await db.participant.findMany({ where: { email: { endsWith: `${run}@aitbaar-test.example` } }, select: { id: true } });
  await deleteAuditLogs(
    { where: { OR: [{ userId: { in: userIds } }, { entityId: { in: [...ids, ...userIds] } }] } },
    { eventIds: ids, participantIds: participants.map((p) => p.id) },
  );
  await db.event.deleteMany({ where: { id: { in: ids } } });
  await db.participant.deleteMany({ where: { id: { in: participants.map((p) => p.id) } } });
  await db.throttle.deleteMany({ where: { key: { contains: run } } });
  await clearTestAuthRateLimits();
  await db.user.deleteMany({ where: { id: { in: userIds } } }); // cascades profiles and sessions
  await db.$disconnect();
});

describe("organizer profiles", () => {
  it("are created on demand with a slug derived from the name, and are idempotent", async () => {
    const a = await ensureOrganizerProfile(alice);
    expect(a.slug).toBe(`alice-${run}`);
    expect(a.displayName).toBe(alice.name);
    expect((await ensureOrganizerProfile(alice)).id).toBe(a.id);
    expect(await db.organizerProfile.count({ where: { userId: alice.id } })).toBe(1);
  });

  it("never hand two organizers the same address, even when created at the same moment", async () => {
    const same = `Twin Org ${run}`;
    const t1 = await makeUser("twin1", "HOST", same);
    const t2 = await makeUser("twin2", "HOST", same);
    const t3 = await makeUser("twin3", "HOST", same);
    const [p1, p2, p3] = await Promise.all([t1, t2, t3].map((u) => ensureOrganizerProfile(u)));
    expect(new Set([p1.slug, p2.slug, p3.slug]).size).toBe(3);
    // Concurrent calls for the same user converge on one row.
    const [x, y] = await Promise.all([ensureOrganizerProfile(bob), ensureOrganizerProfile(bob)]);
    expect(x.id).toBe(y.id);
    expect(await db.organizerProfile.count({ where: { userId: bob.id } })).toBe(1);
  });

  it("can be edited, with validation, uniqueness and an audit entry", async () => {
    const before = await getOwnProfile(alice);
    const updated = await updateOwnProfile(alice, {
      displayName: "Alice Events",
      slug: `alice-events-${run}`,
      bio: "We run community events.",
      website: "alice.example",
      location: "Karachi",
    });
    expect(updated).toMatchObject({ displayName: "Alice Events", website: "https://alice.example/", location: "Karachi" });
    expect(await code(updateOwnProfile(alice, { displayName: "X", slug: "ok-slug", website: "javascript:alert(1)" }))).toBe("INVALID_INPUT");
    expect(await code(updateOwnProfile(alice, { displayName: "Alice", slug: "Bad Slug!" }))).toBe("INVALID_INPUT");

    // Another organizer cannot take an address that is already in use.
    await getOwnProfile(bob);
    expect(await code(updateOwnProfile(bob, { displayName: "Bob", slug: updated.slug }))).toBe("CONFLICT");
    expect(await db.organizerProfile.count({ where: { slug: updated.slug } })).toBe(1);

    const log = await db.auditLog.findFirst({ where: { action: "ORGANIZER_PROFILE_UPDATED", userId: alice.id } });
    expect(log?.metadata).toMatchObject({ slugFrom: before.slug, slugTo: updated.slug });
  });

  it("are created automatically when an organizer signs up through Better Auth", async () => {
    process.env.ALLOW_REGISTRATION = "true";
    const email = emailOf("signup");
    await auth.api.signUpEmail({ body: { name: `Signup Org ${run}`, email, password: PASSWORD } });
    const user = await db.user.findUniqueOrThrow({ where: { email }, include: { organizerProfile: true } });
    userIds.push(user.id);
    expect(user.role).toBe("HOST");
    expect(user.organizerProfile?.slug).toBe(`signup-org-${run}`);
  });
});

describe("public event and organizer pages", () => {
  it("setup: two organizers with events in different states", async () => {
    const csv = `name,email\nPat Public,${emailOf("pat")}\n`;
    const draft = await createEvent(alice, { name: `Draft Event ${run}`, date: "2026-12-01" });
    const live = await createEvent(alice, { name: `Live Event ${run}`, date: "2026-12-02", description: "Open to all.", location: "Karachi" });
    const bobs = await createEvent(bob, { name: `Bob Event ${run}`, date: "2026-12-03" });
    for (const [k, e] of Object.entries({ draft, live, bobs })) {
      eventIds[k] = e.id;
      tokens[k] = e.attendanceToken;
    }
    await importParticipants(alice, live.id, csv);
    await transitionEvent(alice, live.id, "PUBLISHED");
    await transitionEvent(bob, bobs.id, "PUBLISHED");
  });

  it("lists only published events on an organizer's public page", async () => {
    const page = await getPublicOrganizer((await getOwnProfile(alice)).slug);
    expect(page?.events.map((e) => e.name)).toEqual([`Live Event ${run}`]); // draft hidden
    expect(page?.profile.displayName).toBe("Alice Events");
  });

  it("never exposes private data or the check-in token", async () => {
    const aliceSlug = (await getOwnProfile(alice)).slug;
    const page = await getPublicOrganizer(aliceSlug);
    const event = await getPublicEvent(`live-event-${run}`);
    const everything = JSON.stringify({ page, event });
    expect(everything).not.toContain(tokens.live);
    expect(everything).not.toContain(alice.email);
    expect(everything).not.toContain(alice.id);
    expect(everything).not.toContain(emailOf("pat"));
    expect(everything.toLowerCase()).not.toContain("attendancetoken");
    expect(Object.keys(event!.event).sort()).toEqual(
      [
        "attendanceStatus", "certificateEnabled", "certificatesAvailable", "completionCertificate", "completionEnabled",
        "date", "dayCertificates", "days", "description", "endDate", "endTime", "id", "location", "name", "registration",
        "slug", "startDate", "startTime", "status", "totalDays",
      ].sort(),
    );
    expect(Object.keys(page!.profile).sort()).toEqual([
      "bio", "createdAt", "displayName", "image", "isVerified", "jobTitle", "location", "organizerId",
      "secondaryRole", "slug", "stats", "verifiedAt", "website",
    ]);
    expect(Object.keys(page!.profile.stats).sort()).toEqual([
      "attendanceRate", "certificatesIssued", "completedImpactEvents", "eligibleRegistrations", "impactScore",
      "isActive", "isTrusted", "publishedEvents", "uniqueParticipantsReached",
    ]);
    expect(page!.profile).not.toHaveProperty("id");
    expect(page!.profile).not.toHaveProperty("userId");
    expect(page!.profile).not.toHaveProperty("email");
    // The registration block never carries counts, capacities or anything about other guests.
    const reg = event!.event.registration;
    expect(Object.keys(reg).sort()).toEqual(["fields", "questions", "reason", "showTicketNames", "state", "tickets"]);
    for (const t of reg.tickets) {
      expect(Object.keys(t).sort()).toEqual(["availability", "description", "id", "name", "requireApproval", "salesEndAt", "salesStartAt"]);
    }
  });

  it("resolves an event by slug with its organizer, and hides drafts", async () => {
    const live = await getPublicEvent(`live-event-${run}`);
    expect(live?.event.name).toBe(`Live Event ${run}`);
    expect(live?.organizer.slug).toBe((await getOwnProfile(alice)).slug);
    expect(await getPublicEvent(`draft-event-${run}`)).toBeNull();
    expect(await getPublicEvent("does-not-exist")).toBeNull();
    expect(await getPublicEvent("../../etc/passwd")).toBeNull();
    expect(await getPublicOrganizer("nobody-here")).toBeNull();
    expect(await getPublicOrganizer("UPPER")).toBeNull();
  });

  it("does not show an event under another organizer", async () => {
    const bobEvent = await getPublicEvent(`bob-event-${run}`);
    expect(bobEvent?.organizer.slug).toBe((await getOwnProfile(bob)).slug);
    const alicePage = await getPublicOrganizer((await getOwnProfile(alice)).slug);
    expect(alicePage?.events.some((e) => e.name.startsWith("Bob"))).toBe(false);
  });

  it("does not list the platform admin as an organizer", async () => {
    await ensureOrganizerProfile(admin);
    expect(await getPublicOrganizer((await ensureOrganizerProfile(admin)).slug)).toBeNull();
  });
});

describe("platform admin management", () => {
  it("is admin-only", async () => {
    for (const fn of [
      () => getPlatformSummary(alice),
      () => listOrganizers(alice),
      () => listAllEvents(alice),
      () => getOrganizerDetail(alice, bob.id),
      () => getAdminEventDetail(alice, eventIds.bobs),
      () => suspendOrganizer(alice, bob.id),
      () => reactivateOrganizer(alice, bob.id),
    ]) {
      expect(await code(fn())).toBe("FORBIDDEN");
    }
  });

  it("gives the admin the whole platform, scoped correctly", async () => {
    const summary = await getPlatformSummary(admin);
    expect(summary.organizers).toBeGreaterThanOrEqual(2);
    const events = await listAllEvents(admin, { q: run });
    expect(events.items.map((e) => e.name).sort()).toEqual([`Bob Event ${run}`, `Draft Event ${run}`, `Live Event ${run}`]);
    expect((await listAllEvents(admin, { q: run, status: "PUBLISHED" })).total).toBe(2);
    expect((await listAllEvents(admin, { q: `alice ${run}` })).total).toBe(2); // search by organizer

    const detail = await getAdminEventDetail(admin, eventIds.live);
    expect(detail.event.createdBy.id).toBe(alice.id);
    expect(detail.stats.registered).toBe(1);
    expect(detail.activity.length).toBeGreaterThan(0);

    const orgs = await listOrganizers(admin, { q: run });
    expect(orgs.items.some((o) => o.id === admin.id)).toBe(false);
    expect(orgs.items.find((o) => o.id === alice.id)?.organizerProfile?.slug).toBe("alice-events-" + run);
    expect(await code(getOrganizerDetail(admin, admin.id))).toBe("NOT_FOUND"); // admins are not organizers
  });

  it("cannot suspend itself, another admin, or someone who does not exist", async () => {
    expect(await code(suspendOrganizer(admin, admin.id))).toBe("NOT_FOUND");
    expect(await code(suspendOrganizer(admin, "nobody"))).toBe("NOT_FOUND");
  });
});

describe("suspending an organizer", () => {
  it("opens attendance for a live check-in to test against", async () => {
    await openAttendance(alice, eventIds.live);
    const ok = await markAttendance(tokens.live, emailOf("pat"), { ip: ip() });
    expect(ok.eventName).toBe(`Live Event ${run}`);
  });

  it("signs them out, takes public pages offline and switches off check-in", async () => {
    const signIn = await auth.api.signInEmail({ body: { email: emailOf("signup"), password: PASSWORD }, returnHeaders: true });
    const signupId = signIn.response.user.id;
    expect(await db.session.count({ where: { userId: signupId } })).toBeGreaterThan(0);

    await suspendOrganizer(admin, alice.id, "spam");
    await suspendOrganizer(admin, alice.id); // idempotent
    expect(await db.auditLog.count({ where: { action: "ORGANIZER_SUSPENDED", entityId: alice.id } })).toBe(1);

    // Public pages are gone.
    expect(await getPublicOrganizer((await getOwnProfile(alice)).slug)).toBeNull();
    expect(await getPublicEvent(`live-event-${run}`)).toBeNull();
    // Check-in is refused, and the check-in page shows the closed state.
    expect(await code(markAttendance(tokens.live, emailOf("pat"), { ip: ip() }))).toBe("ATTENDANCE_CLOSED");
    expect((await getEventForAttendance(tokens.live))?.attendanceStatus).toBe("CLOSED");
    // Other organizers are untouched.
    expect(await getPublicEvent(`bob-event-${run}`)).not.toBeNull();

    // Sessions are deleted at once.
    await suspendOrganizer(admin, signupId);
    expect(await db.session.count({ where: { userId: signupId } })).toBe(0);
  });

  it("blocks sign-in with the right password, and does not reveal anything for a wrong one", async () => {
    const right = await auth.api.signInEmail({ body: { email: emailOf("signup"), password: PASSWORD } }).catch((e) => e);
    expect(right).toBeInstanceOf(Error);
    expect(String(right.message)).toMatch(/suspended/i);
    expect(await db.session.count({ where: { user: { email: emailOf("signup") } } })).toBe(0);

    const wrong = await auth.api.signInEmail({ body: { email: emailOf("signup"), password: "wrong-password-123" } }).catch((e) => e);
    expect(String(wrong.message)).not.toMatch(/suspended/i);
  });

  it("is fully reversible", async () => {
    await reactivateOrganizer(admin, alice.id);
    await reactivateOrganizer(admin, alice.id); // idempotent
    await reactivateOrganizer(admin, (await db.user.findUniqueOrThrow({ where: { email: emailOf("signup") } })).id);
    expect(await getPublicEvent(`live-event-${run}`)).not.toBeNull();
    expect((await getEventForAttendance(tokens.live))?.attendanceStatus).toBe("OPEN");
    const back = await auth.api.signInEmail({ body: { email: emailOf("signup"), password: PASSWORD } });
    expect(back.user.email).toBe(emailOf("signup"));
    expect(await db.auditLog.count({ where: { action: "ORGANIZER_REACTIVATED", entityId: alice.id } })).toBe(1);
    const detail = await getOrganizerDetail(admin, alice.id);
    expect(detail.history.map((h) => h.action)).toEqual(["ORGANIZER_REACTIVATED", "ORGANIZER_SUSPENDED"]);
  });
});
