/**
 * Voice catalogue. Re-runnable: upserts by slug and switches off any voice not listed here.
 * Voices come from the ContentVoice backend: Google TTS in each English accent it supports
 * (engineVoice = Google's accent domain), plus the user's own cloned voice.
 * Each Google accent has one (female) voice, so voices are named after a city in that accent.
 */
import { existsSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { SAMPLE_SCRIPTS } from "../src/lib/script";

// Local runs read .env; on the server the variables come from the host.
if (!process.env.DATABASE_URL && existsSync(".env")) process.loadEnvFile(".env");

const prisma = new PrismaClient();

type V = {
  slug: string;
  name: string;
  accent: string;
  gender: string;
  description: string;
  tags: string[];
  engine: "gtts" | "clone";
  engineVoice: string;
};

const SAMPLE = (SAMPLE_SCRIPTS.English ?? "").replace(/s*[(longs+)?pause]s*/gi, " ");
const g = (slug: string, name: string, accent: string, tld: string, description: string, tags: string[]): V => ({
  slug, name, accent, gender: "Female", description, tags, engine: "gtts", engineVoice: tld,
});

const VOICES: V[] = [
  g("lagos", "Lagos", "Nigerian", "com.ng", "Clear Nigerian English for announcements, adverts and lessons.", ["Announcements", "Everyday"]),
  g("accra", "Accra", "Ghanaian", "com.gh", "Ghanaian English with a bright, friendly tone.", ["Friendly", "Social"]),
  g("joburg", "Joburg", "South African", "co.za", "South African English for promos and explainers.", ["Explainers", "Adverts"]),
  g("london", "London", "British", "co.uk", "Polished British English for narration.", ["Narrator", "Formal"]),
  g("new-york", "New York", "American", "com", "Standard American English for apps and tutorials.", ["Explainers", "Apps"]),
  g("toronto", "Toronto", "Canadian", "ca", "Canadian English, calm and even.", ["Calm", "Tutorials"]),
  g("sydney", "Sydney", "Australian", "com.au", "Relaxed Australian English.", ["Friendly", "Social"]),
  g("dublin", "Dublin", "Irish", "ie", "Soft Irish English for stories.", ["Storyteller", "Warm"]),
  g("mumbai", "Mumbai", "Indian", "co.in", "Indian English for customer messages and lessons.", ["Lessons", "Support"]),
  g("auckland", "Auckland", "New Zealand", "co.nz", "New Zealand English, clear and light.", ["Everyday", "Calm"]),
  g("singapore", "Singapore", "Singaporean", "com.sg", "Singaporean English, crisp and quick.", ["Corporate", "Everyday"]),
  g("manila", "Manila", "Filipino", "com.ph", "Filipino English with a warm delivery.", ["Warm", "Support"]),
  g("kuala-lumpur", "Kuala Lumpur", "Malaysian", "com.my", "Malaysian English for notices and promos.", ["Announcements", "Adverts"]),
  {
    slug: "my-voice",
    name: "My voice",
    accent: "Your own",
    gender: "Your voice",
    description: "Your own voice, cloned from a short recording. Upload it once from the Library.",
    tags: ["Cloned", "Personal"],
    engine: "clone",
    engineVoice: "",
  },
];

async function main() {
  let i = 0;
  for (const v of VOICES) {
    const data = {
      name: v.name,
      language: "English",
      accent: v.accent,
      gender: v.gender,
      ageRange: "Adult",
      description: v.description,
      tags: v.tags,
      premium: false,
      engine: v.engine,
      engineVoice: v.engineVoice,
      sampleText: SAMPLE,
      sortOrder: v.engine === "clone" ? -1 : i++,
      active: true,
    };
    await prisma.voice.upsert({ where: { slug: v.slug }, update: data, create: { slug: v.slug, ...data } });
  }
  // Older voices (Azure / ElevenLabs) stay in the table so past clips keep their names, but leave the catalogue.
  const off = await prisma.voice.updateMany({ where: { slug: { notIn: VOICES.map((v) => v.slug) }, active: true }, data: { active: false } });
  console.log(`Seeded ${VOICES.length} voices; switched off ${off.count} old ones.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
