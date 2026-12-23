import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

function createClient() {
  const connectionString =
    process.env.DATABASE_URL ??
    // `next build` imports modules without a database; connections are lazy so this is never used.
    (process.env.NEXT_PHASE === "phase-production-build"
      ? "postgresql://build:build@localhost:5432/build"
      : undefined);
  if (!connectionString) throw new Error("DATABASE_URL is not set");
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
    // Prisma defaults to a 2s wait and a 5s limit. Several of our transactions make a handful of round
    // trips to a remote database, so a slow moment must not turn into an "expired transaction" error.
    transactionOptions: { maxWait: 10_000, timeout: 30_000 },
  });
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db: PrismaClient = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;

export type Tx = Parameters<Parameters<PrismaClient["$transaction"]>[0]>[0];
export type DbClient = PrismaClient | Tx;
