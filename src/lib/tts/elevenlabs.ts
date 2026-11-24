import "server-only";
import type { Engine } from "./types";

/**
 * ElevenLabs text to speech, raw 24 kHz PCM out.
 * Not exercised against a live key yet — first run with real keys should be checked by ear.
 */
const STYLE: Record<string, { stability: number; style: number }> = {
  natural: { stability: 0.5, style: 0.15 },
  calm: { stability: 0.75, style: 0 },
  energetic: { stability: 0.3, style: 0.6 },
  formal: { stability: 0.85, style: 0.05 },
};

export const elevenlabs: Engine = {
  id: "elevenlabs",
  configured: () => !!process.env.ELEVENLABS_API_KEY,
  async synth(voice, text, opts) {
    const st = STYLE[opts.style] ?? STYLE.natural;
    const res = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=pcm_24000`,
      {
        method: "POST",
        headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY!, "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          model_id: process.env.ELEVENLABS_MODEL || "eleven_multilingual_v2",
          voice_settings: {
            stability: st.stability,
            similarity_boost: 0.75,
            style: st.style,
            speed: Math.min(1.2, Math.max(0.7, opts.speed)),
          },
        }),
        signal: AbortSignal.timeout(90_000),
      },
    );
    if (!res.ok) throw new Error(`ElevenLabs ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`);
    const buf = new Uint8Array(await res.arrayBuffer());
    const n = Math.floor(buf.length / 2);
    const dv = new DataView(buf.buffer, buf.byteOffset, n * 2);
    const out = new Int16Array(n);
    for (let i = 0; i < n; i++) out[i] = dv.getInt16(i * 2, true);
    return { samples: out, sampleRate: 24_000 };
  },
};

/** ELEVENLABS_VOICE_MAP={"kemi":"<voice id>"} lets ops wire voices without touching the database. */
export function elevenVoiceFor(slug: string, stored: string) {
  try {
    const map = JSON.parse(process.env.ELEVENLABS_VOICE_MAP || "{}") as Record<string, string>;
    return map[slug] || stored;
  } catch {
    return stored;
  }
}
