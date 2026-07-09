/**
 * Prisma Client Singleton (Prisma v7 + Driver Adapter)
 *
 * Uses @prisma/adapter-pg with a pg.Pool for connection management.
 * Prevents multiple instances during Next.js hot-reloading in development.
 *
 * Connection strategy:
 *   - DATABASE_URL = Supabase pooler URL (port 6543, PgBouncer)
 *   - DIRECT_URL   = Supabase direct URL (port 5432, for migrations in prisma.config.ts)
 *
 * Usage:
 *   import { prisma } from "@/lib/prisma";
 *   const users = await prisma.user.findMany();
 */

import { PrismaClient } from "@prisma/client";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function createPrismaClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error(
      "DATABASE_URL environment variable is not set. Check your .env.local file."
    );
  }

  const pool = new Pool({ connectionString });
  const adapter = new PrismaPg(pool);

  return new PrismaClient({
    adapter,
    log:
      process.env.NODE_ENV === "development"
        ? ["query", "warn", "error"]
        : ["warn", "error"],
  });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
