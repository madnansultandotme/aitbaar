/**
 * Controlled first-admin setup (safe for production).
 *   ADMIN_EMAIL=you@example.com ADMIN_NAME="Your Name" ADMIN_PASSWORD='long-password' npm run admin:create
 * Values come from the environment so no credentials live in the repository.
 */
import { createPrisma, upsertCredentialUser } from "./lib";

async function main() {
  const { ADMIN_EMAIL, ADMIN_NAME, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD (and optionally ADMIN_NAME).");
  if (ADMIN_PASSWORD.length < 10) throw new Error("ADMIN_PASSWORD must be at least 10 characters.");
  const prisma = createPrisma();
  try {
    const result = await upsertCredentialUser(prisma, {
      name: ADMIN_NAME || "Administrator",
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
      role: "ADMIN",
    });
    console.log(`${result.created ? "Created" : "Updated"} admin ${result.email}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
