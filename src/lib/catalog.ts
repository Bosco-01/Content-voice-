import "server-only";
import { api } from "./cvapi";

/**
 * Newer backend catalogues: standard-voice languages and accents, voices sold in the
 * voice shop (admin "presets"), and the user's own recorded voices.
 * The shop and recording replies have no published schema yet, so the readers
 * below accept the field names the backend is likely to use.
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

/* ───────── Standard-voice languages ───────── */

export type GttsAccent = { name: string; tld: string };
export type GttsLanguage = { code: string; name: string; accents: GttsAccent[] };

const ENGLISH_ONLY: GttsLanguage[] = [{ code: "en", name: "English", accents: [{ name: "Nigeria", tld: "com.ng" }] }];
let langCache: { at: number; list: GttsLanguage[] } | null = null;

/** Languages and accents standard voices can read in. Public on the backend; cached for an hour. */
export async function gttsLanguages(): Promise<GttsLanguage[]> {
  if (langCache && Date.now() - langCache.at < 60 * 60_000) return langCache.list;
  const r = await api<unknown>("/api/v1/gtts/options", { timeoutMs: 8000 });
  const list = r.ok
    ? listOf(r.data, "languages")
        .map((l) => ({
          code: str(l.code),
          name: str(l.name, str(l.code)),
          accents: listOf(l.accents).map((a) => ({ name: str(a.name), tld: str(a.tld) })).filter((a) => a.tld),
        }))
        .filter((l) => l.code && l.accents.length)
    : [];
  if (!list.length) return langCache?.list ?? ENGLISH_ONLY;
  langCache = { at: Date.now(), list };
  return list;
}

/** Checks a language/accent pair against the backend's list. */
export async function validAccent(language: string, tld: string) {
  const l = (await gttsLanguages()).find((x) => x.code === language);
  return !!l?.accents.some((a) => a.tld === tld);
}

/* ───────── Voice shop ───────── */

export type ShopVoice = {
  id: number;
  name: string;
  gender: string;
  style: string;
  priceMinor: number;
  currency: string;
  owned: boolean;
};

const toShopVoice = (p: Obj, owned: Set<number>): ShopVoice | null => {
  const id = num(pick(p, "id", "preset_id", "voice_preset_id", "voice_id"), NaN);
  if (!Number.isFinite(id)) return null;
  return {
    id,
    name: str(pick(p, "name", "display_name", "title"), `Voice ${id}`),
    gender: str(pick(p, "gender")),
    style: str(pick(p, "style", "expression")),
    priceMinor: num(pick(p, "price_minor", "amount_minor", "price")),
    currency: str(pick(p, "currency"), "NGN"),
    owned: owned.has(id) || pick(p, "owned", "purchased", "is_owned") === true,
  };
};

const ownedIds = (platform: Obj[]) => new Set(platform.map((x) => num(pick(x, "preset_id", "voice_preset_id", "voice_id", "id"), NaN)).filter(Number.isFinite));

/** The user's voices on the backend: bought shop voices and their own uploads. */
async function userVoices(token: string): Promise<{ platform: Obj[]; uploaded: Obj[] } | null> {
  const r = await api<unknown>("/api/v1/user/voices", { token, timeoutMs: 8000 });
  if (!r.ok || !isObj(r.data)) return null;
  return { platform: listOf(r.data.platform_voices, "voices", "items"), uploaded: listOf(r.data.uploaded_voices, "voices", "items") };
}

/** Every voice for sale, marked with whether this user owns it. */
export async function shopVoices(token?: string): Promise<ShopVoice[]> {
  const [cat, mine] = await Promise.all([api<unknown>("/api/v1/voices", { token, timeoutMs: 8000 }), token ? userVoices(token) : Promise.resolve(null)]);
  const owned = ownedIds(mine?.platform ?? []);
  const forSale = cat.ok && isObj(cat.data) ? listOf(cat.data.voice_presets, "presets", "voices") : [];
  const list = forSale.map((p) => toShopVoice(p, owned)).filter((v): v is ShopVoice => !!v);
  // Bought voices that are no longer on sale stay usable.
  for (const p of mine?.platform ?? []) {
    const v = toShopVoice(isObj(p.preset) ? { ...p.preset, ...p } : p, owned);
    if (v && !list.some((x) => x.id === v.id)) list.push({ ...v, owned: true });
  }
  return list;
}

/** Shop voices this user has bought. */
export async function ownedShopVoices(token: string): Promise<ShopVoice[]> {
  return (await shopVoices(token)).filter((v) => v.owned);
}

/* ───────── The user's recorded voices ───────── */

export type VoiceRecording = { id: number; name: string; status: string; createdAt: string | null };

/** Recordings the user has uploaded for their own voice (newest first, as the backend sends them). */
export async function voiceRecordings(token: string): Promise<VoiceRecording[]> {
  const r = await api<unknown>("/api/v1/user/voice-profile", { token, timeoutMs: 8000 });
  if (!r.ok || !isObj(r.data)) return [];
  return listOf(r.data.profiles, "items")
    .map((p) => {
      const id = num(pick(p, "id", "profile_id", "voice_profile_id"), NaN);
      return {
        id,
        name: str(pick(p, "name", "label", "filename", "original_filename"), `Recording ${id}`),
        status: str(pick(p, "status", "state"), "ready"),
        createdAt: str(pick(p, "created_at", "uploaded_at"), "") || null,
      };
    })
    .filter((p) => Number.isFinite(p.id));
}
