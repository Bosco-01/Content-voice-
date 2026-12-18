import "server-only";
import type { Voice } from "@prisma/client";
import { defaultGttsVoice, findGttsVoice, gttsVoices, ownedShopVoices, voiceProfileState, type GttsVoice, type ShopVoice, type VoiceProfile } from "./catalog";
import { prisma } from "./db";

/**
 * Voice options mirror the ContentVoice backend API only:
 *  - "gtts": each language + accent pair returned by GET /api/v1/voices (gtts.languages)
 *  - "preset": a voice preset the signed-in user has bought (GET /api/v1/user/voices)
 *  - "profile": a voice sample the signed-in user uploaded (GET /api/v1/user/voice-profile)
 *
 * There is no locally invented voice catalogue.
 */
export type VoiceKind = "gtts" | "preset" | "profile";

export type VoiceDTO = {
  id: string;
  slug: string;
  kind: VoiceKind;
  /** For standard voices, the API's exact accent name (e.g. "Nigeria"); for presets, the preset name. */
  name: string;
  /** The API's exact language name (e.g. "English"); empty for presets. */
  language: string;
  accent: string;
  /** Standard voices only: API language code and accent domain, used for generation. */
  languageCode?: string;
  tld?: string;
  gender: string;
  ageRange: string;
  description: string;
  tags: string[];
  premium: boolean;
  available: boolean;
  note: string | null;
  demo: boolean;
  /** Empty when the voice has no public sample (preset voices). */
  sampleUrl: string;
  /** The sample's words, for the karaoke highlight. */
  sampleLine: string;
  favourite: boolean;
  /** Set for a voice bought in the voice shop (its backend id). */
  shopId?: number;
};

function gttsVoiceDTO(v: GttsVoice, favourites: Set<string>): VoiceDTO {
  return {
    id: v.slug,
    slug: v.slug,
    kind: "gtts",
    name: v.accent,
    language: v.language,
    accent: v.accent,
    languageCode: v.languageCode,
    tld: v.tld,
    gender: "",
    ageRange: "",
    description: "",
    tags: [],
    premium: false,
    available: true,
    note: null,
    demo: false,
    sampleUrl: `/api/voices/${v.slug}/sample`,
    sampleLine: v.sampleText,
    favourite: favourites.has(v.slug),
  };
}

/** A preset voice, shown in the studio once the API says the user owns it. */
export function shopVoiceDTO(v: ShopVoice, favourite = false): VoiceDTO {
  return {
    id: `shop-${v.id}`,
    slug: `shop-${v.id}`,
    kind: "preset",
    name: v.name,
    language: "",
    accent: "",
    gender: v.gender,
    ageRange: "",
    description: "",
    tags: v.style ? [v.style] : [],
    premium: false,
    available: true,
    note: null,
    demo: false,
    sampleUrl: "",
    sampleLine: "",
    favourite,
    shopId: v.id,
  };
}

/** An uploaded personal voice profile, usable once the backend says it's ready. */
export function profileVoiceDTO(p: VoiceProfile, favourite = false): VoiceDTO {
  const note =
    p.status === "processing"
      ? "Preparing"
      : p.status === "failed"
        ? "Try uploading again"
        : p.status === "missing"
          ? "Upload a sample first"
          : p.status === "unknown"
            ? "Status unavailable"
            : null;
  return {
    id: `profile-${p.id}`,
    slug: `profile-${p.id}`,
    kind: "profile",
    name: p.name,
    language: "",
    accent: "",
    gender: "",
    ageRange: "",
    description: "Your uploaded voice",
    tags: [],
    premium: false,
    available: p.status === "ready",
    note,
    demo: false,
    sampleUrl: "",
    sampleLine: "",
    favourite,
  };
}

export async function favouriteSlugs(userId?: string): Promise<Set<string>> {
  if (!userId) return new Set();
  const favs = await prisma.favourite.findMany({ where: { userId }, select: { voice: { select: { slug: true } } } });
  return new Set(favs.map((f) => f.voice.slug));
}

export async function listVoices(userId?: string, token?: string, profiles?: VoiceProfile[]): Promise<VoiceDTO[]> {
  const [voices, favourites, owned, mine] = await Promise.all([
    gttsVoices(),
    favouriteSlugs(userId),
    token ? ownedShopVoices(token) : Promise.resolve([] as ShopVoice[]),
    profiles ? Promise.resolve(profiles) : token ? voiceProfileState(token).then((s) => s.profiles) : Promise.resolve([] as VoiceProfile[]),
  ]);
  return [
    ...voices.map((v) => gttsVoiceDTO(v, favourites)),
    ...owned.map((v) => shopVoiceDTO(v, favourites.has(`shop-${v.id}`))),
    ...mine.map((p) => profileVoiceDTO(p, favourites.has(`profile-${p.id}`))),
  ];
}

/** The default standard voice declared by the API, for the login/sign-up preview. */
export async function promoVoice(): Promise<{ slug: string; label: string } | null> {
  const v = await defaultGttsVoice();
  if (!v) return null;
  return { slug: v.slug, label: v.accent === "Default" ? `${v.language} · ${v.accent}` : `${v.accent} · ${v.language}` };
}

/* ───────── Local rows for clip history and favourites ───────── */

/** Creates or refreshes the local Voice row used as the foreign key for clips and favourites. */
export async function ensureGttsVoiceRow(v: GttsVoice): Promise<Voice> {
  const data = {
    name: v.accent,
    language: v.language,
    accent: v.accent,
    gender: "",
    ageRange: "",
    description: "",
    tags: [] as string[],
    premium: false,
    engine: "gtts",
    engineVoice: v.tld,
    sampleText: v.sampleText,
    active: true,
  };
  return prisma.voice.upsert({
    where: { slug: v.slug },
    update: data,
    create: { slug: v.slug, sortOrder: 0, ...data },
  });
}

/** Creates or refreshes the hidden local row for a bought preset voice. */
export async function ensureShopVoiceRow(v: ShopVoice): Promise<Voice> {
  const slug = `shop-${v.id}`;
  const data = {
    name: v.name,
    language: "",
    accent: "Voice shop",
    gender: v.gender,
    ageRange: "",
    description: "",
    tags: v.style ? [v.style] : ([] as string[]),
    premium: true,
    engine: "clone",
    engineVoice: String(v.id),
    sampleText: "",
    active: false,
  };
  return prisma.voice.upsert({
    where: { slug },
    update: data,
    create: { slug, sortOrder: 0, ...data },
  });
}

/** Creates or refreshes the hidden local row for a user's uploaded voice profile. */
export async function ensureProfileVoiceRow(v: VoiceProfile): Promise<Voice> {
  const slug = `profile-${v.id}`;
  const data = {
    name: v.name,
    language: "",
    accent: "My voice",
    gender: "",
    ageRange: "",
    description: "Your uploaded voice",
    tags: [] as string[],
    premium: false,
    engine: "clone",
    engineVoice: `profile:${v.id}`,
    sampleText: "",
    active: false,
  };
  return prisma.voice.upsert({
    where: { slug },
    update: data,
    create: { slug, sortOrder: 0, ...data },
  });
}

/** Resolves an API voice slug to a local row, for favourites. Returns null for unknown/unsupported voices. */
export async function ensureFavouriteVoice(slug: string, token: string): Promise<Voice | null> {
  const standard = await findGttsVoice(slug);
  if (standard) return ensureGttsVoiceRow(standard);
  const shop = /^shop-(\d+)$/.exec(slug);
  if (shop) {
    const id = Number(shop[1]);
    const owned = (await ownedShopVoices(token)).find((v) => v.id === id);
    if (owned) return ensureShopVoiceRow(owned);
  }
  const profile = /^profile-(\d+)$/.exec(slug);
  if (profile) {
    const id = Number(profile[1]);
    const found = (await voiceProfileState(token)).profiles.find((p) => p.id === id);
    if (found) return ensureProfileVoiceRow(found);
  }
  return null;
}
