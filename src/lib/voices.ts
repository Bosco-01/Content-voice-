import "server-only";
import type { Voice } from "@prisma/client";
import { prisma } from "./db";
import { stripPauses } from "./script";
import { isDemoEngine, resolveEngine } from "./tts";

export type VoiceDTO = {
  id: string;
  slug: string;
  name: string;
  language: string;
  accent: string;
  gender: string;
  ageRange: string;
  description: string;
  tags: string[];
  premium: boolean;
  available: boolean;
  demo: boolean;
  sampleUrl: string;
  /** The sample's words, for the karaoke highlight. */
  sampleLine: string;
  favourite: boolean;
};

export function toDTO(v: Voice, favourites: Set<string> = new Set()): VoiceDTO {
  return {
    id: v.id,
    slug: v.slug,
    name: v.name,
    language: v.language,
    accent: v.accent,
    gender: v.gender,
    ageRange: v.ageRange,
    description: v.description,
    tags: v.tags,
    premium: v.premium,
    available: !!resolveEngine(v),
    demo: isDemoEngine(v),
    sampleUrl: `/api/voices/${v.slug}/sample`,
    sampleLine: stripPauses(v.sampleText),
    favourite: favourites.has(v.id),
  };
}

export async function listVoices(userId?: string): Promise<VoiceDTO[]> {
  const [voices, favs] = await Promise.all([
    prisma.voice.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    userId ? prisma.favourite.findMany({ where: { userId }, select: { voiceId: true } }) : Promise.resolve([]),
  ]);
  const set = new Set(favs.map((f) => f.voiceId));
  return voices.map((v) => toDTO(v, set));
}
