import "server-only";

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

const MP3_BITRATES: Record<string, number[]> = {
  // [version-layer] → kbps by index (Layer III only; that's what TTS services send)
  "1": [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
  "2": [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
};
const MP3_RATES: Record<number, number[]> = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };

/**
 * Duration and waveform for an MP3 without decoding it. Walks the Layer III frames and reads
 * each frame's global_gain (the encoder's loudness step, 1.5 dB each) for the waveform:
 * it follows speech closely and drops to near zero in silence.
 */
export function analyseMp3(buf: Uint8Array, buckets = 96): { durationMs: number; peaks: number[] } {
  let i = 0;
  // Skip an ID3v2 tag.
  if (buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33 && buf.length > 10) {
    i = 10 + ((buf[6] & 0x7f) << 21) + ((buf[7] & 0x7f) << 14) + ((buf[8] & 0x7f) << 7) + (buf[9] & 0x7f);
  }
  let seconds = 0;
  const energy: number[] = [];
  while (i + 6 < buf.length) {
    if (buf[i] !== 0xff || (buf[i + 1] & 0xe0) !== 0xe0) {
      i++;
      continue;
    }
    const ver = (buf[i + 1] >> 3) & 3; // 3 = MPEG1, 2 = MPEG2, 0 = MPEG2.5
    const layer = (buf[i + 1] >> 1) & 3; // 1 = Layer III
    const crc = !(buf[i + 1] & 1);
    const kbps = MP3_BITRATES[ver === 3 ? "1" : "2"][(buf[i + 2] >> 4) & 15];
    const rate = MP3_RATES[ver]?.[(buf[i + 2] >> 2) & 3];
    if (ver === 1 || layer !== 1 || !kbps || !rate) {
      i++;
      continue;
    }
    const pad = (buf[i + 2] >> 1) & 1;
    const mono = (buf[i + 3] >> 6) === 3;
    const spf = ver === 3 ? 1152 : 576;
    const len = Math.floor(((spf / 8) * kbps * 1000) / rate) + pad;
    if (len < 8) break;
    // The first frame may be a Xing/Info header (encoder metadata, no audio): skip it.
    const tag = String.fromCharCode(...buf.subarray(i + 4, Math.min(i + len, i + 60)));
    if (!energy.length && (tag.includes("Xing") || tag.includes("Info") || tag.includes("VBRI"))) {
      i += len;
      continue;
    }
    seconds += spf / rate;
    // global_gain follows main_data_begin + private bits (+ scfsi on MPEG1), part2_3_length (12) and big_values (9).
    const bit = (ver === 3 ? (mono ? 18 : 20) : mono ? 9 : 10) + 21;
    const side = i + 4 + (crc ? 2 : 0);
    const word = (buf[side + (bit >> 3)] << 8) | buf[side + (bit >> 3) + 1];
    energy.push((word >> (16 - 8 - (bit & 7))) & 0xff);
    i += len;
  }
  if (!energy.length) return { durationMs: 0, peaks: [] };
  const size = energy.length / buckets;
  const raw = Array.from({ length: buckets }, (_, b) => {
    const from = Math.floor(b * size);
    const to = Math.max(from + 1, Math.floor((b + 1) * size));
    return Math.max(...energy.slice(from, to));
  });
  // Gain is logarithmic (1.5 dB a step). Show the top 36 dB (24 steps), like a dB-scaled meter.
  const top = Math.max(...raw);
  return { durationMs: Math.round(seconds * 1000), peaks: raw.map((g) => Math.round(Math.max(0, Math.min(1, (g - (top - 24)) / 24)) * 100) / 100) };
}

/** "wav" | "mp3" | null from the first bytes. */
export function sniffAudio(buf: Uint8Array): "wav" | "mp3" | null {
  if (buf.length < 4) return null;
  if (buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46) return "wav";
  if (buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) return "mp3";
  if (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0) return "mp3";
  return null;
}
