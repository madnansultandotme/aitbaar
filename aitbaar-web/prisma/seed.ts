/**
 * DEVELOPMENT seed only. Refuses to run in production.
 * Passwords are random and printed once (or taken from SEED_PASSWORD); nothing is hard-coded.
 */
import { createPrisma, randomPassword, upsertCredentialUser } from "./lib";

async function main() {
  if (process.env.NODE_ENV === "production") throw new Error("Refusing to seed in production. Use `npm run admin:create`.");
  const prisma = createPrisma();
  try {
    const password = process.env.SEED_PASSWORD || randomPassword();
    const admin = await upsertCredentialUser(prisma, { name: "Dev Admin", email: "admin@aitbaar.test", password, role: "ADMIN" });
    const host = await upsertCredentialUser(prisma, { name: "Dev Host", email: "host@aitbaar.test", password, role: "HOST" });

    // The organizer's public page, so the sample event has a working public URL.
    const profile = await prisma.organizerProfile.upsert({
      where: { userId: host.id },
      update: {},
      create: {
        userId: host.id,
        slug: "dev-host",
        displayName: "Dev Host",
        bio: "Sample organizer created by the development seed.",
        location: "Karachi",
      },
    });

    const event = await prisma.event.upsert({
      where: { slug: "hack-day-2026" },
      update: {},
      create: {
        name: "Hack Day 2026",
        slug: "hack-day-2026",
        description: "Sample event created by the development seed.",
        date: new Date("2026-10-24T00:00:00Z"),
        startTime: "09:00",
        endTime: "17:00",
        location: "Karachi",
        status: "PUBLISHED",
        attendanceToken: "devSeedToken01",
        certificateCode: "HKD",
        createdById: host.id,
        days: { create: [{ dayNumber: 1, date: new Date("2026-10-24T00:00:00Z"), startTime: "09:00", endTime: "17:00" }] },
      },
      include: { days: true },
    });
    const oneDay = event.days[0] ?? (await prisma.eventDay.findFirstOrThrow({ where: { eventId: event.id }, orderBy: { dayNumber: "asc" } }));

    // A three-day event, to try per-day attendance, day certificates and the completion certificate.
    const summit = await prisma.event.upsert({
      where: { slug: "summit-2026" },
      update: {},
      create: {
        name: "Summit 2026",
        slug: "summit-2026",
        description: "A three-day sample event created by the development seed.",
        date: new Date("2026-11-05T00:00:00Z"),
        location: "Lahore",
        status: "PUBLISHED",
        attendanceToken: "devSeedToken02",
        certificateCode: "SMT",
        createdById: host.id,
        days: {
          create: [
            { dayNumber: 1, date: new Date("2026-11-05T00:00:00Z"), label: "Workshops", startTime: "09:00", endTime: "17:00" },
            { dayNumber: 2, date: new Date("2026-11-06T00:00:00Z"), label: "Talks", startTime: "09:00", endTime: "17:00" },
            { dayNumber: 3, date: new Date("2026-11-07T00:00:00Z"), label: "Demos", startTime: "09:00", endTime: "13:00" },
          ],
        },
      },
      include: { days: { orderBy: { dayNumber: "asc" } } },
    });
    const summitDays = summit.days.length
      ? summit.days
      : await prisma.eventDay.findMany({ where: { eventId: summit.id }, orderBy: { dayNumber: "asc" } });

    // Every event has at least one ticket type; seeded guests are GOING on it (the default status).
    const ticketFor = async (eventId: string) =>
      (await prisma.ticketType.findFirst({ where: { eventId }, orderBy: { position: "asc" } })) ??
      (await prisma.ticketType.create({ data: { eventId, name: "Standard", position: 0 } }));
    const eventTicket = await ticketFor(event.id);
    const summitTicket = await ticketFor(summit.id);

    const people = [
      { name: "Ali Khan", email: "ali.khan@example.com", organization: "Zeppelin Labs" },
      { name: "Sara Ahmed", email: "sara.ahmed@example.com", organization: "Zeppelin Labs" },
      { name: "Muhammad Adnan Sultan", email: "adnan@example.com", organization: "Zeppelin Labs" },
    ];
    for (const [i, p] of people.entries()) {
      const participant = await prisma.participant.upsert({ where: { email: p.email }, update: {}, create: { name: p.name, email: p.email } });
      const details = { name: p.name, organization: p.organization };
      await prisma.registration.upsert({
        where: { eventId_participantId: { eventId: event.id, participantId: participant.id } },
        update: {},
        create: { eventId: event.id, participantId: participant.id, registrationId: `REG-${1001 + i}`, ticketTypeId: eventTicket.id, ...details },
      });
      const present = async (eventId: string, dayId: string) =>
        prisma.attendance.upsert({
          where: { dayId_participantId: { dayId, participantId: participant.id } },
          update: {},
          create: { eventId, dayId, participantId: participant.id, status: "PRESENT" },
        });
      // Hack Day: Ali and Sara attend, Muhammad does not.
      if (i < 2) await present(event.id, oneDay.id);

      await prisma.registration.upsert({
        where: { eventId_participantId: { eventId: summit.id, participantId: participant.id } },
        update: {},
        create: { eventId: summit.id, participantId: participant.id, registrationId: `SMT-${1001 + i}`, ticketTypeId: summitTicket.id, ...details },
      });
      // Summit: Ali attends all three days, Sara the first two, Muhammad none.
      const summitDaysAttended = [3, 2, 0][i] ?? 0;
      for (const day of summitDays.slice(0, summitDaysAttended)) await present(summit.id, day.id);
    }

    console.log("Seed complete.");
    console.log(`  Admin: ${admin.email}`);
    console.log(`  Host:  ${host.email}`);
    console.log(`  Public pages: /o/${profile.slug}, /o/${profile.slug}/${event.slug} and /o/${profile.slug}/${summit.slug}`);
    console.log("  Summit 2026 has three days: Ali attended all three, Sara two, Muhammad none.");
    console.log("  Dashboards: /organizer (host) and /admin (admin)");
    console.log(`  Password (dev only): ${password}`);
    console.log("  Hack Day 2026: Ali and Sara are marked present; Muhammad is registered but absent.");
    console.log("  Upload a template in the app to enable certificate generation.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
