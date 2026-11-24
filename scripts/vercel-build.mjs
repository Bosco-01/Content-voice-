/**
 * Vercel build: prisma generate → migrate deploy → seed voices → next build.
 * Uses whichever database variable the connected integration provides, and fails with a
 * plain explanation (instead of a Prisma stack trace) when no database is connected.
 */
import { execSync } from "node:child_process";
import { findDbUrl } from "./db-url.mjs";

const run = (cmd, env = process.env) => execSync(cmd, { stdio: "inherit", env });

const direct = findDbUrl("direct");
if (!direct) {
  console.error(`
──────────────────────────────────────────────────────────────────────
 ContentVoice needs a Postgres database, and none is connected.

 In Vercel: Project → Storage → create/connect a Postgres database
 (Neon works), or Settings → Environment Variables → add DATABASE_URL
 for Production and Preview. Then redeploy.

 Accepted variable names: DATABASE_URL, DATABASE_URL_UNPOOLED,
 POSTGRES_URL_NON_POOLING, POSTGRES_PRISMA_URL, POSTGRES_URL.
──────────────────────────────────────────────────────────────────────
`);
  process.exit(1);
}

console.log(`[build] database: using ${direct.name} for migrations`);
const env = { ...process.env, DATABASE_URL: direct.url };
run("npx prisma generate", env);
run("npx prisma migrate deploy", env);
run("npx tsx prisma/seed.ts", env);
if (!process.env.BLOB_READ_WRITE_TOKEN) {
  console.warn("[build] warning: BLOB_READ_WRITE_TOKEN is not set — connect a private Blob store or audio generation will fail.");
}
if (!process.env.AUTH_SECRET) {
  console.warn("[build] warning: AUTH_SECRET is not set — sign-in will fail until you add it.");
}
run("npx next build");
