import "server-only";
import { PrismaClient } from "@prisma/client";

const g = globalThis as unknown as { __cvPrisma?: PrismaClient };

export const prisma = g.__cvPrisma ?? new PrismaClient();
if (process.env.NODE_ENV !== "production") g.__cvPrisma = prisma;
