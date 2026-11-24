import "server-only";
import type { Voice } from "@prisma/client";
import { concat, normalise, peaks, silence, toRate, trim } from "../audio";
import type { StyleId } from "../plans";
import { toPieces } from "../script";
import { azure } from "./azure";
import { elevenlabs, elevenVoiceFor } from "./elevenlabs";
import { mock } from "./mock";
import type { Engine } from "./types";

const ENGINES: Record<string, Engine> = { azure, elevenlabs, mock };

export class VoiceUnavailable extends Error {}

/** Which engine (and provider voice id) will speak for this voice right now. */
export function resolveEngine(voice: Pick<Voice, "engine" | "engineVoice" | "slug">): { engine: Engine; id: string } | null {
  if (process.env.TTS_PROVIDER === "mock") return { engine: mock, id: voice.slug };
  const engine = ENGINES[voice.engine];
  const id = voice.engine === "elevenlabs" ? elevenVoiceFor(voice.slug, voice.engineVoice) : voice.engineVoice;
  if (engine && engine.id !== "mock" && engine.configured() && id) return { engine, id };
  // Without keys: demo engine in development, unavailable in production.
  if (process.env.NODE_ENV !== "production" || engine?.id === "mock") return { engine: mock, id: voice.slug };
  return null;
}

export function isDemoEngine(voice: Pick<Voice, "engine" | "engineVoice" | "slug">) {
  return resolveEngine(voice)?.engine.id === "mock";
}

function seedOf(slug: string) {
  let h = 2166136261;
  for (let i = 0; i < slug.length; i++) h = Math.imul(h ^ slug.charCodeAt(i), 16777619);
  return h >>> 0;
}

export type Rendered = { samples: Int16Array; durationMs: number; peaks: number[]; engine: string };

/** Speaks a whole script: chunks long text, inserts pauses, joins and normalises. */
export async function render(
  voice: Pick<Voice, "engine" | "engineVoice" | "slug" | "gender" | "language">,
  text: string,
  opts: { speed: number; style: StyleId },
): Promise<Rendered> {
  const resolved = resolveEngine(voice);
  if (!resolved) throw new VoiceUnavailable("This voice isn't available right now. Please pick another voice.");
  const { engine, id } = resolved;
  const synthOpts = { ...opts, gender: voice.gender, language: voice.language, seed: seedOf(voice.slug) };

  const parts: Int16Array[] = [];
  for (const piece of toPieces(text)) {
    if (piece.kind === "pause") parts.push(silence(piece.seconds));
    else {
      const pcm = await engine.synth(id, piece.text, synthOpts);
      parts.push(trim(toRate(pcm)));
      parts.push(silence(0.12));
    }
  }
  const samples = normalise(concat(parts));
  return {
    samples,
    durationMs: Math.round((samples.length / 24_000) * 1000),
    peaks: peaks(samples),
    engine: engine.id,
  };
}
