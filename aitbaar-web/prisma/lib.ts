import "dotenv/config";
import { randomBytes } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Role } from "../src/generated/prisma/client";

export function createPrisma() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

export function randomPassword(): string {
  return randomBytes(15).toString("base64url");
}

/** Creates or updates a credential user (Better Auth compatible password hash). */
export async function upsertCredentialUser(
  prisma: PrismaClient,
  input: { name: string; email: string; password: string; role: Role },
) {
  const email = input.email.trim().toLowerCase();
  const passwordHash = await hashPassword(input.password);
  const existing = await prisma.user.findUnique({ where: { email } });
  const id = existing?.id ?? randomBytes(16).toString("hex");

  await prisma.user.upsert({
    where: { email },
    create: { id, name: input.name, email, role: input.role, emailVerified: true },
    update: { name: input.name, role: input.role },
  });
  const account = await prisma.account.findFirst({ where: { userId: id, providerId: "credential" } });
  if (account) {
    await prisma.account.update({ where: { id: account.id }, data: { password: passwordHash } });
  } else {
    await prisma.account.create({
      data: { id: randomBytes(16).toString("hex"), accountId: id, providerId: "credential", userId: id, password: passwordHash },
    });
  }
  return { id, email, created: !existing };
}
