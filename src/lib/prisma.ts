import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

/**
 * The POS runs directly on PostgreSQL. There is no local database any more, so
 * every read and write in the app goes through this client.
 */
const globalForPrisma = globalThis as typeof globalThis & { prisma?: PrismaClient };

function createClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not set. The POS stores everything in PostgreSQL — add it to .env.local.",
    );
  }

  const adapter = new PrismaPg({
    connectionString,
    // Hosted Postgres usually presents a chain Node has no root for. The
    // connection is still encrypted; only the issuer goes unverified.
    ssl: /sslmode=(require|prefer|verify)/.test(connectionString)
      ? { rejectUnauthorized: false }
      : undefined,
    // Serverless runs many short-lived instances at once, so each one holds a
    // small share of the database's connection budget. A long-running server
    // is a single process and can afford a bigger pool.
    max: process.env.VERCEL ? 3 : 10,
  });

  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.prisma ?? createClient();

// Reused across dev hot reloads so we don't leak connection pools.
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

/* ------------------------------ money helpers ---------------------------- */

/**
 * Prisma returns NUMERIC columns as Decimal objects. Adding those with `+`
 * concatenates strings, so everything crossing into the app is converted once,
 * here, rather than being guarded at each call site.
 */
export function toNumber(value: unknown): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === "number") return value;
  return Number(value.toString());
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}
