import "server-only";
import { PrismaClient } from "@prisma/client";

/**
 * Accept the variable names Vercel's database integrations use (Neon, Supabase, Vercel Postgres),
 * so connecting a database works without renaming anything. Same order as scripts/db-url.mjs.
 */
if (!process.env.DATABASE_URL) {
  const name = ["POSTGRES_PRISMA_URL", "POSTGRES_URL", "DATABASE_URL_UNPOOLED", "POSTGRES_URL_NON_POOLING", "DIRECT_URL"].find(
    (n) => process.env[n]?.trim(),
  );
  if (name) process.env.DATABASE_URL = process.env[name];
}

const g = globalThis as unknown as { __cvPrisma?: PrismaClient };

export const prisma = g.__cvPrisma ?? new PrismaClient();
if (process.env.NODE_ENV !== "production") g.__cvPrisma = prisma;
