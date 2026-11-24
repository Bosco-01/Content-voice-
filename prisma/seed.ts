/**
 * Voice catalogue. Re-runnable: upserts by slug, never deletes.
 * Names match each voice's audible gender with an even split per language (PRD VL-7).
 * Engines: Azure for Nigerian / British / American / South African English and French;
 * ElevenLabs for Yorùbá and Hausa voices and accented English (ids via ELEVENLABS_VOICE_MAP).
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
  language: string;
  accent: string;
  gender: "Female" | "Male";
  ageRange: string;
  description: string;
  tags: string[];
  premium?: boolean;
  engine: "azure" | "elevenlabs";
  engineVoice?: string;
};

const EN = SAMPLE_SCRIPTS.English.replace(/\s*\[pause\]\s*/g, " ");
const sample = (lang: string) => (SAMPLE_SCRIPTS[lang] ?? EN).replace(/\s*\[pause\]\s*/g, " ");

const VOICES: V[] = [
  // Nigerian English
  { slug: "amaka", name: "Amaka", language: "English", accent: "Nigerian", gender: "Female", ageRange: "Adult", description: "Warm and clear, made for announcements and explainers.", tags: ["Warm", "Announcements"], engine: "azure", engineVoice: "en-NG-EzinneNeural" },
  { slug: "tunde", name: "Tunde", language: "English", accent: "Nigerian", gender: "Male", ageRange: "Adult", description: "Confident news-anchor delivery.", tags: ["News anchor", "Formal"], engine: "azure", engineVoice: "en-NG-AbeoNeural" },
  { slug: "chidi", name: "Chidi", language: "English", accent: "Nigerian", gender: "Male", ageRange: "Young adult", description: "Upbeat and punchy for adverts and promos.", tags: ["Energetic", "Adverts"], premium: true, engine: "elevenlabs" },
  { slug: "ifeoma", name: "Ifeoma", language: "English", accent: "Nigerian", gender: "Female", ageRange: "Mature", description: "Calm narrator for lessons and audiobooks.", tags: ["Calm", "Narrator"], premium: true, engine: "elevenlabs" },
  // Yorùbá-accented English + Yorùbá
  { slug: "bisi", name: "Bisi", language: "English", accent: "Yorùbá", gender: "Female", ageRange: "Adult", description: "Friendly Lagos tone for social videos.", tags: ["Friendly", "Social"], engine: "elevenlabs" },
  { slug: "kunle", name: "Kunle", language: "English", accent: "Yorùbá", gender: "Male", ageRange: "Adult", description: "Rich storyteller voice.", tags: ["Storyteller", "Warm"], engine: "elevenlabs" },
  { slug: "kemi", name: "Kemi", language: "Yorùbá", accent: "Yorùbá", gender: "Female", ageRange: "Adult", description: "Native Yorùbá for adverts and church notices.", tags: ["Warm", "Announcements"], engine: "elevenlabs" },
  { slug: "femi", name: "Femi", language: "Yorùbá", accent: "Yorùbá", gender: "Male", ageRange: "Mature", description: "Native Yorùbá with a steady, trusted delivery.", tags: ["Formal", "Narrator"], engine: "elevenlabs" },
  // Hausa-accented English + Hausa
  { slug: "amina", name: "Amina", language: "English", accent: "Hausa", gender: "Female", ageRange: "Adult", description: "Soft, warm storyteller.", tags: ["Warm", "Storyteller"], engine: "elevenlabs" },
  { slug: "musa", name: "Musa", language: "English", accent: "Hausa", gender: "Male", ageRange: "Adult", description: "Clear and formal for public announcements.", tags: ["Formal", "Announcements"], engine: "elevenlabs" },
  { slug: "zainab", name: "Zainab", language: "Hausa", accent: "Hausa", gender: "Female", ageRange: "Young adult", description: "Native Hausa, bright and friendly.", tags: ["Friendly", "Adverts"], engine: "elevenlabs" },
  { slug: "sani", name: "Sani", language: "Hausa", accent: "Hausa", gender: "Male", ageRange: "Adult", description: "Native Hausa radio voice.", tags: ["News anchor", "Radio"], premium: true, engine: "elevenlabs" },
  // International English
  { slug: "grace", name: "Grace", language: "English", accent: "British", gender: "Female", ageRange: "Adult", description: "Polished British narrator.", tags: ["Narrator", "Calm"], engine: "azure", engineVoice: "en-GB-SoniaNeural" },
  { slug: "oliver", name: "Oliver", language: "English", accent: "British", gender: "Male", ageRange: "Adult", description: "Crisp British presenter.", tags: ["Formal", "Corporate"], engine: "azure", engineVoice: "en-GB-RyanNeural" },
  { slug: "ava", name: "Ava", language: "English", accent: "American", gender: "Female", ageRange: "Young adult", description: "Bright American voice for apps and promos.", tags: ["Bright", "Adverts"], engine: "azure", engineVoice: "en-US-JennyNeural" },
  { slug: "james", name: "James", language: "English", accent: "American", gender: "Male", ageRange: "Adult", description: "Relaxed American explainer voice.", tags: ["Friendly", "Explainers"], engine: "azure", engineVoice: "en-US-GuyNeural" },
  { slug: "lerato", name: "Lerato", language: "English", accent: "South African", gender: "Female", ageRange: "Adult", description: "Warm South African tone.", tags: ["Warm", "Social"], premium: true, engine: "azure", engineVoice: "en-ZA-LeahNeural" },
  { slug: "thabo", name: "Thabo", language: "English", accent: "South African", gender: "Male", ageRange: "Adult", description: "Steady South African presenter.", tags: ["Formal", "Corporate"], premium: true, engine: "azure", engineVoice: "en-ZA-LukeNeural" },
  // French
  { slug: "camille", name: "Camille", language: "French", accent: "French", gender: "Female", ageRange: "Adult", description: "Natural French narrator.", tags: ["Narrator", "Calm"], engine: "azure", engineVoice: "fr-FR-DeniseNeural" },
  { slug: "louis", name: "Louis", language: "French", accent: "French", gender: "Male", ageRange: "Adult", description: "Clear French presenter.", tags: ["Formal", "Announcements"], engine: "azure", engineVoice: "fr-FR-HenriNeural" },
];

async function main() {
  let i = 0;
  for (const v of VOICES) {
    const data = {
      name: v.name,
      language: v.language,
      accent: v.accent,
      gender: v.gender,
      ageRange: v.ageRange,
      description: v.description,
      tags: v.tags,
      premium: !!v.premium,
      engine: v.engine,
      sampleText: sample(v.language),
      sortOrder: i++,
    };
    await prisma.voice.upsert({
      where: { slug: v.slug },
      // Never overwrite an engine voice id someone has set in the database.
      update: data,
      create: { slug: v.slug, ...data, engineVoice: v.engineVoice ?? "" },
    });
  }
  console.log(`Seeded ${VOICES.length} voices.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
