import "server-only";
import { api } from "./cvapi";
import { sampleTextFor, stripPauses } from "./script";

/**
 * The ContentVoice backend is the single source of truth for voices:
 *  - GET /api/v1/voices       standard voices (languages + accents), voice presets, generation options
 *  - GET /api/v1/gtts/options standard-voice options, including the API's default language and accent
 *  - GET /api/v1/user/voices  the signed-in user's bought presets
 *
 * Nothing here falls back to a hard-coded local voice catalogue: if the API is unreachable
 * the app shows no voices rather than inventing options the API does not support.
 */

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);
const pick = (o: Obj, ...keys: string[]) => keys.map((k) => o[k]).find((v) => v !== undefined && v !== null);
const str = (v: unknown, d = "") => (typeof v === "string" ? v : typeof v === "number" ? String(v) : d);
const num = (v: unknown, d = 0) => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() && !isNaN(+v) ? +v : d);
const listOf = (v: unknown, ...keys: string[]): Obj[] => {
  if (Array.isArray(v)) return v.filter(isObj);
  if (isObj(v)) for (const k of keys) if (Array.isArray(v[k])) return (v[k] as unknown[]).filter(isObj);
  return [];
};

/* ───────── Standard-voice languages and accents ───────── */

export type GttsAccent = { name: string; tld: string };
export type GttsLanguage = { code: string; name: string; accents: GttsAccent[] };
export type GttsOptions = { languages: GttsLanguage[]; defaultLanguage: string; defaultTld: string };

const parseLanguages = (v: unknown): GttsLanguage[] =>
  listOf(v)
    .map((l) => ({
      code: str(l.code),
      name: str(l.name, str(l.code)),
      accents: listOf(l.accents)
        .map((a) => ({ name: str(a.name), tld: str(a.tld) }))
        .filter((a) => a.tld),
    }))
    .filter((l) => l.code && l.accents.length);

const EMPTY_OPTIONS: GttsOptions = { languages: [], defaultLanguage: "", defaultTld: "" };
let optionsCache: { at: number; value: GttsOptions } | null = null;

/** Languages and accents standard voices read in, plus the API's declared default voice. Cached for an hour. */
export async function gttsOptions(): Promise<GttsOptions> {
  if (optionsCache && Date.now() - optionsCache.at < 60 * 60_000) return optionsCache.value;
  const r = await api<unknown>("/api/v1/gtts/options", { timeoutMs: 8000 });
  if (!r.ok || !isObj(r.data)) return optionsCache?.value ?? EMPTY_OPTIONS;
  const d = r.data;
  const languages = parseLanguages(d.languages);
  if (!languages.length) return optionsCache?.value ?? EMPTY_OPTIONS;
  const requestedLanguage = str(d.default_language);
  const language = languages.find((l) => l.code === requestedLanguage) ?? languages[0];
  const requestedTld = str(d.default_tld);
  const defaultTld = language.accents.some((a) => a.tld === requestedTld) ? requestedTld : language.accents[0].tld;
  const value: GttsOptions = { languages, defaultLanguage: language.code, defaultTld };
  optionsCache = { at: Date.now(), value };
  return value;
}

export async function gttsLanguages(): Promise<GttsLanguage[]> {
  return (await gttsOptions()).languages;
}

/* ───────── Voice shop presets ───────── */

export type ShopVoice = {
  id: number;
  name: string;
  gender: string;
  style: string;
  priceMinor: number;
  currency: string;
  owned: boolean;
};

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : "");

const toShopVoice = (p: Obj, owned: Set<number>): ShopVoice | null => {
  const id = num(pick(p, "id", "preset_id", "voice_preset_id", "voice_id"), NaN);
  if (!Number.isFinite(id)) return null;
  return {
    id,
    name: str(pick(p, "name", "display_name", "title"), `Voice ${id}`),
    gender: cap(str(pick(p, "gender"))),
    style: str(pick(p, "style", "expression")),
    priceMinor: num(pick(p, "price_minor", "amount_minor", "price")),
    currency: str(pick(p, "currency"), "NGN"),
    owned: owned.has(id) || pick(p, "owned", "purchased", "is_owned") === true,
  };
};

const ownedIds = (platform: Obj[]) => new Set(platform.map((x) => num(pick(x, "preset_id", "voice_preset_id", "voice_id", "id"), NaN)).filter(Number.isFinite));

/** Presets bought by this user on the backend. Uploaded personal recordings are not part of the app. */
async function userPresets(token: string): Promise<Obj[] | null> {
  const r = await api<unknown>("/api/v1/user/voices", { token, timeoutMs: 8000 });
  if (!r.ok || !isObj(r.data)) return null;
  return listOf(r.data.platform_voices, "voices", "items");
}

/* ───────── The API voice catalogue ───────── */

export type GttsVoice = {
  /** Stable slug derived from the API's language code and accent domain. */
  slug: string;
  languageCode: string;
  language: string;
  accent: string;
  tld: string;
  sampleText: string;
};

type Catalogue = {
  gttsEnabled: boolean;
  languages: GttsLanguage[];
  presets: ShopVoice[];
  expressions: string[];
  speeds: number[];
};

const EMPTY_CATALOGUE: Catalogue = { gttsEnabled: false, languages: [], presets: [], expressions: [], speeds: [] };
let catalogueCache: { at: number; value: Catalogue } | null = null;

export const gttsSlug = (languageCode: string, tld: string) =>
  `gtts-${languageCode.toLowerCase()}-${tld.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")}`;

function gttsVoiceList(catalogue: Catalogue): GttsVoice[] {
  if (!catalogue.gttsEnabled) return [];
  return catalogue.languages.flatMap((language) =>
    language.accents.map((accent) => ({
      slug: gttsSlug(language.code, accent.tld),
      languageCode: language.code,
      language: language.name,
      accent: accent.name,
      tld: accent.tld,
      sampleText: stripPauses(sampleTextFor(language.code)),
    })),
  );
}

/** Parses GET /api/v1/voices and caches it for five minutes. */
export async function voiceCatalogue(): Promise<Catalogue> {
  if (catalogueCache && Date.now() - catalogueCache.at < 5 * 60_000) return catalogueCache.value;
  const r = await api<unknown>("/api/v1/voices", { timeoutMs: 8000 });
  if (!r.ok || !isObj(r.data)) return catalogueCache?.value ?? EMPTY_CATALOGUE;
  const d = r.data;
  const gtts = isObj(d.gtts) ? d.gtts : {};
  const languages = parseLanguages(gtts.languages);
  const presets = listOf(d.voice_presets, "presets", "voices")
    .map((p) => toShopVoice(p, new Set()))
    .filter((v): v is ShopVoice => !!v);
  const gen = isObj(d.generation_options) ? d.generation_options : {};
  const expressions = Array.isArray(gen.expression) ? gen.expression.map((x) => str(x)).filter(Boolean) : [];
  const speeds = Array.isArray(gen.speed) ? gen.speed.map((x) => num(x, NaN)).filter((x) => Number.isFinite(x)) : [];
  const value: Catalogue = { gttsEnabled: gtts.enabled !== false && languages.length > 0, languages, presets, expressions, speeds };
  if (value.gttsEnabled || presets.length) catalogueCache = { at: Date.now(), value };
  return value;
}

/** Every standard voice the API currently offers, in the API's order. */
export async function gttsVoices(): Promise<GttsVoice[]> {
  return gttsVoiceList(await voiceCatalogue());
}

export async function findGttsVoice(slug: string): Promise<GttsVoice | null> {
  return (await gttsVoices()).find((v) => v.slug === slug) ?? null;
}

/** The API's default standard voice (GET /api/v1/gtts/options default_language + default_tld). */
export async function defaultGttsVoice(): Promise<GttsVoice | null> {
  const [options, voices] = await Promise.all([gttsOptions(), gttsVoices()]);
  if (!voices.length) return null;
  const language = options.languages.find((l) => l.code === options.defaultLanguage) ?? options.languages[0];
  const tld = language?.accents.some((a) => a.tld === options.defaultTld) ? options.defaultTld : language?.accents[0]?.tld;
  return voices.find((v) => v.languageCode === language?.code && v.tld === tld) ?? voices[0];
}

/** Every preset for sale, marked with whether this user owns it. */
export async function shopVoices(token?: string): Promise<ShopVoice[]> {
  const [catalogue, platform] = await Promise.all([voiceCatalogue(), token ? userPresets(token) : Promise.resolve(null)]);
  const owned = ownedIds(platform ?? []);
  const list = catalogue.presets.map((p) => ({ ...p, owned: p.owned || owned.has(p.id) }));
  // Bought voices that are no longer on sale stay usable.
  for (const raw of platform ?? []) {
    const p = isObj(raw.preset) ? { ...raw.preset, ...raw } : raw;
    const v = toShopVoice(p, owned);
    if (v && !list.some((x) => x.id === v.id)) list.push({ ...v, owned: true });
  }
  return list;
}

/** Presets this user has bought. */
export async function ownedShopVoices(token: string): Promise<ShopVoice[]> {
  return (await shopVoices(token)).filter((v) => v.owned);
}
