import "server-only";
import { analyseMp3, parseWav, peaks, sniffAudio } from "./audio";
import type { AudioFormat } from "./clips";
import { api, API_BASE } from "./cvapi";

export const CLONE_SPEEDS = [0.75, 0.95, 1] as const;
export const EXPRESSIONS = ["natural", "calm", "energetic"] as const;
export type Expression = (typeof EXPRESSIONS)[number];

export type SpeechRequest =
  /** speed: 1 = normal pace; 0.75 reads slowly; above 1 reads faster. preview asks for the backend's 14-second preview. */
  | { engine: "gtts"; text: string; language: string; tld: string; speed: number; preview?: boolean }
  /** A voice preset bought in the voice shop, or one of the user's uploaded voice profiles. */
  | { engine: "clone"; text: string; speed: number; expression: Expression; voiceId?: number; voiceProfileId?: number };

export type Speech = { audio: Buffer; format: AudioFormat; durationMs: number; peaks: number[]; engine: string; meta: Record<string, unknown> };
export type SpeechResult = { ok: true; speech: Speech } | { ok: false; status: number; error: string };

const snapSpeed = (s: number) => CLONE_SPEEDS.reduce((best, v) => (Math.abs(v - s) < Math.abs(best - s) ? v : best), 1 as number);

/** Slow uses the backend's slow reading; faster speeds use its 0–2 speed (0 = normal). */
const gttsPace = (speed: number) => (speed < 0.9 ? { slow: true } : speed > 1.05 ? { speed: Math.min(2, speed) } : {});

/** Finds the audio in a JSON reply: a URL or base64, under whatever key the backend uses. */
function audioRef(data: unknown): { url?: string; base64?: string } {
  const seen = new Set<unknown>();
  const walk = (v: unknown): { url?: string; base64?: string } => {
    if (!v || typeof v !== "object" || seen.has(v)) return {};
    seen.add(v);
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
      if (typeof x !== "string") continue;
      if (/url|path|location|link/i.test(k) && /^(https?:\/\/|\/)/.test(x)) return { url: x };
      if (/audio|base64|b64|content|data/i.test(k) && x.length > 200 && /^[A-Za-z0-9+/=\s]+$/.test(x.slice(0, 400).replace(/^data:audio\/[\w-]+;base64,/, ""))) {
        return { base64: x.replace(/^data:audio\/[\w-]+;base64,/, "") };
      }
    }
    for (const x of Object.values(v as Record<string, unknown>)) {
      const r = walk(x);
      if (r.url || r.base64) return r;
    }
    return {};
  };
  return walk(data);
}

async function fetchAudio(url: string, auth: { token?: string; apiKey?: string }): Promise<Buffer | null> {
  const abs = url.startsWith("/") ? `${API_BASE}${url}` : url;
  const sameHost = abs.startsWith(API_BASE);
  const headers: Record<string, string> = {};
  if (sameHost && auth.token) headers.Authorization = `Bearer ${auth.token}`;
  if (sameHost && auth.apiKey) headers["X-API-Key"] = auth.apiKey;
  try {
    const res = await fetch(abs, { headers, cache: "no-store", signal: AbortSignal.timeout(60_000) });
    return res.ok ? Buffer.from(await res.arrayBuffer()) : null;
  } catch {
    return null;
  }
}

export function describeAudio(audio: Buffer, hint: string): Omit<Speech, "audio" | "engine" | "meta"> {
  const format: AudioFormat = sniffAudio(audio) ?? (/wav/i.test(hint) ? "wav" : "mp3");
  if (format === "wav") {
    try {
      const pcm = parseWav(audio);
      return { format, durationMs: Math.round((pcm.samples.length / pcm.sampleRate) * 1000), peaks: peaks(pcm.samples) };
    } catch {
      /* fall through to a size-based estimate */
    }
  }
  const a = format === "mp3" ? analyseMp3(audio) : { durationMs: 0, peaks: [] as number[] };
  return { format, durationMs: a.durationMs || Math.round((audio.length * 8) / 32), peaks: a.peaks.length ? a.peaks : Array(96).fill(0.5) };
}

/**
 * Generates speech on the backend. With a user token it bills that user's tokens
 * (/api/v1/user/...); with an API key it bills the key's owner (/api/v1/...).
 */
export async function synthesize(req: SpeechRequest, auth: { token?: string; apiKey?: string }): Promise<SpeechResult> {
  const base = auth.token ? "/api/v1/user" : "/api/v1";
  const path =
    req.engine === "gtts"
      ? `${base}/gtts/speech${req.preview ? "/preview" : ""}`
      : `${base}/speech`;
  const json =
    req.engine === "gtts"
      ? { text: req.text, language: req.language, tld: req.tld, ...gttsPace(req.speed) }
      : {
          text: req.text,
          language: "en",
          speed: snapSpeed(req.speed),
          expression: req.expression,
          ...(req.voiceId !== undefined ? { voice_id: req.voiceId } : {}),
          ...(req.voiceProfileId !== undefined ? { voice_profile_id: req.voiceProfileId } : {}),
        };
  const r = await api<Record<string, unknown>>(path, { ...auth, json, idempotent: true, timeoutMs: 240_000 });
  if (!r.ok) return r;

  let audio: Buffer | null = null;
  let meta: Record<string, unknown> = {};
  if (r.bytes) audio = r.bytes;
  else if (r.data) {
    meta = r.data;
    const ref = audioRef(r.data);
    if (ref.base64) audio = Buffer.from(ref.base64, "base64");
    else if (ref.url) audio = await fetchAudio(ref.url, auth);
  }
  if (!audio || audio.length < 100 || !sniffAudio(audio)) {
    console.error("[speech] no audio in backend reply", path, r.contentType, JSON.stringify(meta).slice(0, 500));
    return { ok: false, status: 502, error: "The voice service replied without audio. Please try again shortly." };
  }
  return { ok: true, speech: { audio, ...describeAudio(audio, r.contentType), engine: req.engine, meta } };
}
