import "server-only";
import { Mp3Encoder } from "@breezystack/lamejs";

/** Mono 16-bit PCM. Everything in the pipeline is resampled to this rate. */
export const RATE = 24_000;
export type Pcm = { samples: Int16Array; sampleRate: number };

export function silence(seconds: number): Int16Array {
  return new Int16Array(Math.round(seconds * RATE));
}

export function concat(parts: Int16Array[]): Int16Array {
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Int16Array(total);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

/** Linear resample to RATE (engines normally already return 24 kHz). */
export function toRate(pcm: Pcm): Int16Array {
  if (pcm.sampleRate === RATE) return pcm.samples;
  const ratio = pcm.sampleRate / RATE;
  const n = Math.floor(pcm.samples.length / ratio);
  const out = new Int16Array(n);
  for (let i = 0; i < n; i++) {
    const x = i * ratio;
    const a = Math.floor(x);
    const b = Math.min(a + 1, pcm.samples.length - 1);
    out[i] = Math.round(pcm.samples[a] + (pcm.samples[b] - pcm.samples[a]) * (x - a));
  }
  return out;
}

/** Trims leading/trailing near-silence so joined segments don't drift apart. */
export function trim(s: Int16Array, threshold = 300): Int16Array {
  let a = 0;
  let b = s.length - 1;
  while (a < b && Math.abs(s[a]) < threshold) a++;
  while (b > a && Math.abs(s[b]) < threshold) b--;
  const pad = Math.round(0.04 * RATE);
  return s.subarray(Math.max(0, a - pad), Math.min(s.length, b + pad));
}

/** Parses a RIFF/WAV buffer (16-bit PCM) into samples. */
export function parseWav(buf: Uint8Array): Pcm {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let sampleRate = RATE;
  let channels = 1;
  let off = 12;
  while (off + 8 <= buf.length) {
    const id = String.fromCharCode(buf[off], buf[off + 1], buf[off + 2], buf[off + 3]);
    const size = dv.getUint32(off + 4, true);
    if (id === "fmt ") {
      channels = dv.getUint16(off + 10, true);
      sampleRate = dv.getUint32(off + 12, true);
    } else if (id === "data") {
      const frames = Math.floor(Math.min(size, buf.length - off - 8) / 2 / channels);
      const out = new Int16Array(frames);
      for (let i = 0; i < frames; i++) out[i] = dv.getInt16(off + 8 + i * 2 * channels, true);
      return { samples: out, sampleRate };
    }
    off += 8 + size + (size % 2);
  }
  throw new Error("WAV has no data chunk");
}

export function encodeWav(samples: Int16Array, rate = RATE): Uint8Array {
  const buf = new ArrayBuffer(44 + samples.length * 2);
  const dv = new DataView(buf);
  const w = (o: number, s: string) => [...s].forEach((c, i) => dv.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF");
  dv.setUint32(4, 36 + samples.length * 2, true);
  w(8, "WAVE");
  w(12, "fmt ");
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true);
  dv.setUint16(22, 1, true);
  dv.setUint32(24, rate, true);
  dv.setUint32(28, rate * 2, true);
  dv.setUint16(32, 2, true);
  dv.setUint16(34, 16, true);
  w(36, "data");
  dv.setUint32(40, samples.length * 2, true);
  new Int16Array(buf, 44).set(samples);
  return new Uint8Array(buf);
}

export function encodeMp3(samples: Int16Array, rate = RATE, kbps = 96): Uint8Array {
  const enc = new Mp3Encoder(1, rate, kbps);
  const chunks: Uint8Array[] = [];
  const block = 1152 * 8;
  for (let i = 0; i < samples.length; i += block) {
    const out = enc.encodeBuffer(samples.subarray(i, i + block));
    if (out.length) chunks.push(new Uint8Array(out));
  }
  const end = enc.flush();
  if (end.length) chunks.push(new Uint8Array(end));
  const total = chunks.reduce((n, c) => n + c.length, 0);
  const mp3 = new Uint8Array(total);
  let o = 0;
  for (const c of chunks) {
    mp3.set(c, o);
    o += c.length;
  }
  return mp3;
}

/** Normalised peaks (0..1) for the waveform, eased so quiet speech still reads. */
export function peaks(samples: Int16Array, buckets = 96): number[] {
  const size = Math.max(1, Math.floor(samples.length / buckets));
  const raw: number[] = [];
  for (let b = 0; b < buckets; b++) {
    let max = 0;
    const end = Math.min(samples.length, (b + 1) * size);
    for (let i = b * size; i < end; i++) {
      const v = Math.abs(samples[i]);
      if (v > max) max = v;
    }
    raw.push(max);
  }
  const top = Math.max(1, ...raw);
  return raw.map((v) => Math.round(Math.sqrt(v / top) * 100) / 100);
}

/** Light peak normalisation to about -1 dBFS so every voice plays at a similar loudness. */
export function normalise(samples: Int16Array): Int16Array {
  let max = 1;
  for (let i = 0; i < samples.length; i++) max = Math.max(max, Math.abs(samples[i]));
  const gain = Math.min(4, (32767 * 0.89) / max);
  if (Math.abs(gain - 1) < 0.02) return samples;
  const out = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i++) out[i] = Math.max(-32768, Math.min(32767, Math.round(samples[i] * gain)));
  return out;
}
