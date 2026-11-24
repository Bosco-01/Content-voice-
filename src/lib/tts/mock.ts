import "server-only";
import { RATE } from "../audio";
import type { Engine } from "./types";

/**
 * Demo engine: a small formant "babble" synthesiser. It is NOT speech — it follows the
 * script's rhythm (syllables, commas, full stops) so the whole product (player, waveform,
 * downloads, allowances) can be exercised before real voice keys exist.
 */
function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

const VOWELS = [
  [730, 1090], // a
  [530, 1840], // e
  [270, 2290], // i
  [570, 840], // o
  [300, 870], // u
];

export const mock: Engine = {
  id: "mock",
  configured: () => true,
  async synth(_voice, text, opts) {
    let hash = opts.seed * 2654435761;
    for (let i = 0; i < text.length; i++) hash = (hash ^ text.charCodeAt(i)) * 16777619;
    const rand = rng(hash);
    const female = opts.gender.toLowerCase().startsWith("f");
    const style = opts.style;
    const baseF0 = (female ? 205 : 118) * (style === "calm" ? 0.94 : style === "energetic" ? 1.06 : 1);
    const swing = style === "energetic" ? 0.16 : style === "formal" ? 0.05 : style === "calm" ? 0.07 : 0.1;
    const tempo = opts.speed * (style === "energetic" ? 1.08 : style === "calm" ? 0.92 : 1);

    const tokens = text.split(/(\s+)/).filter((t) => t.trim());
    const parts: number[] = [];
    const push = (seconds: number) => {
      for (let i = 0; i < Math.round(seconds * RATE); i++) parts.push(0);
    };
    push(0.12);

    tokens.forEach((word, wi) => {
      const syl = Math.max(1, Math.min(5, (word.match(/[aeiouyàáèéìíòóùúẹọ]+/gi) ?? []).length));
      const sentenceEnd = /[.!?…]["'”’)]*$/.test(word);
      for (let s = 0; s < syl; s++) {
        const dur = (0.1 + rand() * 0.07) / tempo;
        const n = Math.round(dur * RATE);
        const [f1, f2] = VOWELS[Math.floor(rand() * VOWELS.length)];
        const lastSyl = sentenceEnd && s === syl - 1;
        const f0Start = baseF0 * (1 + swing * Math.sin(wi * 0.9 + s));
        const f0End = lastSyl ? f0Start * 0.82 : f0Start * (1 + (rand() - 0.5) * swing);
        let phase = 0;
        const consonant = Math.round((0.012 + rand() * 0.02) * RATE);
        for (let i = 0; i < n; i++) {
          const t = i / n;
          const f0 = f0Start + (f0End - f0Start) * t;
          phase += (2 * Math.PI * f0) / RATE;
          let v = 0;
          for (let k = 1; k <= 10; k++) {
            const f = k * f0;
            const w =
              Math.exp(-(((f - f1) / 160) ** 2)) + 0.55 * Math.exp(-(((f - f2) / 260) ** 2)) + 0.06 / k;
            v += Math.sin(phase * k) * w;
          }
          const env = Math.sin(Math.PI * Math.min(1, t * 1.15)) ** 0.6;
          let sample = v * 0.16 * env;
          if (i < consonant) sample = sample * (i / consonant) + (rand() - 0.5) * 0.12 * (1 - i / consonant);
          parts.push(sample);
        }
      }
      if (sentenceEnd) push(0.38 / tempo);
      else if (/[,;:]$/.test(word)) push(0.2 / tempo);
      else push(0.045 / tempo);
    });
    push(0.15);

    const out = new Int16Array(parts.length);
    for (let i = 0; i < parts.length; i++) out[i] = Math.max(-32768, Math.min(32767, Math.round(parts[i] * 32767)));
    return { samples: out, sampleRate: RATE };
  },
};
