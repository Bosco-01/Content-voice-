import "server-only";
import type { Voice } from "@prisma/client";
import { prisma } from "./db";
import { stripPauses } from "./script";

/**
 * Voices come from the ContentVoice backend:
 *  - "gtts": a standard voice in one English accent each (engineVoice = the accent code, e.g. "com.ng").
 *  - "clone": the signed-in user's own cloned voice; needs a recording uploaded first.
 */
export type VoiceKind = "gtts" | "clone";

export type VoiceDTO = {
  id: string;
  slug: string;
  kind: VoiceKind;
  name: string;
  language: string;
  accent: string;
  gender: string;
  ageRange: string;
  description: string;
  tags: string[];
  premium: boolean;
  available: boolean;
  /** Short reason a voice can't be used yet, shown on its card. */
  note: string | null;
  demo: boolean;
  /** Empty when the voice has no public sample (the user's own voice). */
  sampleUrl: string;
  /** The sample's words, for the karaoke highlight. */
  sampleLine: string;
  favourite: boolean;
  /** Set for a voice bought in the voice shop (its backend id). */
  shopId?: number;
};

export type VoiceContext = { cloneReady?: boolean };

export function toDTO(v: Voice, favourites: Set<string> = new Set(), ctx: VoiceContext = {}): VoiceDTO {
  const kind: VoiceKind = v.engine === "clone" ? "clone" : "gtts";
  const available = kind === "gtts" ? !!v.engineVoice : !!ctx.cloneReady;
  return {
    id: v.id,
    slug: v.slug,
    kind,
    name: v.name,
    language: v.language,
    accent: v.accent,
    gender: v.gender,
    ageRange: v.ageRange,
    description: v.description,
    tags: v.tags,
    premium: v.premium,
    available,
    note: kind === "clone" && !available ? "Record your voice first" : null,
    demo: false,
    sampleUrl: kind === "clone" ? "" : `/api/voices/${v.slug}/sample`,
    sampleLine: stripPauses(v.sampleText),
    favourite: favourites.has(v.id),
  };
}

export async function listVoices(userId?: string, ctx: VoiceContext = {}): Promise<VoiceDTO[]> {
  const [voices, favs] = await Promise.all([
    prisma.voice.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    userId ? prisma.favourite.findMany({ where: { userId }, select: { voiceId: true } }) : Promise.resolve([]),
  ]);
  const set = new Set(favs.map((f) => f.voiceId));
  return voices.map((v) => toDTO(v, set, ctx));
}

/** A bought voice-shop voice, shown in the studio next to the catalogue. */
export function shopVoiceDTO(v: { id: number; name: string; gender: string; style: string }): VoiceDTO {
  const gender = v.gender ? v.gender[0].toUpperCase() + v.gender.slice(1) : "Any";
  return {
    id: `shop-${v.id}`,
    slug: `shop-${v.id}`,
    kind: "clone",
    name: v.name,
    language: "English",
    accent: "Voice shop",
    gender,
    ageRange: "Adult",
    description: "Bought in the voice shop",
    tags: v.style ? [v.style] : [],
    premium: true,
    available: true,
    note: null,
    demo: false,
    sampleUrl: "",
    sampleLine: "",
    favourite: false,
    shopId: v.id,
  };
}
