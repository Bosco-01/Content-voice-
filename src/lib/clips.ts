import "server-only";
import type { Clip, Voice } from "@prisma/client";

export type AudioFormat = "mp3" | "wav";
export const AUDIO_TYPES: Record<AudioFormat, string> = { mp3: "audio/mpeg", wav: "audio/wav" };

export type ClipDTO = {
  id: string;
  text: string;
  chars: number;
  speed: number;
  style: string;
  durationMs: number;
  peaks: number[];
  engine: string;
  createdAt: string;
  expiresAt: string;
  voice: { slug: string; name: string; language: string; accent: string; gender: string };
  streamUrl: string;
  /** One entry per stored file. */
  downloads: { format: AudioFormat; url: string }[];
  /**
   * Set only when the file couldn't be stored: the audio comes inline (base64) so the
   * listener can still play and download it. The clip isn't in History then.
   */
  inline?: { data: string; type: string };
};

export const clipFormats = (c: Pick<Clip, "formats">): AudioFormat[] => {
  const f = (c.formats ?? []).filter((x): x is AudioFormat => x === "mp3" || x === "wav");
  return f.length ? f : ["mp3"];
};

export function clipDTO(c: Clip & { voice: Voice }): ClipDTO {
  return {
    id: c.id,
    text: c.text,
    chars: c.chars,
    speed: c.speed,
    style: c.style,
    durationMs: c.durationMs,
    peaks: (c.peaks as number[]) ?? [],
    engine: c.engine,
    createdAt: c.createdAt.toISOString(),
    expiresAt: c.expiresAt.toISOString(),
    voice: { slug: c.voice.slug, name: c.voice.name, language: c.voice.language, accent: c.voice.accent, gender: c.voice.gender },
    streamUrl: `/api/clips/${c.id}/audio`,
    downloads: clipFormats(c).map((format) => ({ format, url: `/api/clips/${c.id}/audio?format=${format}&download=1` })),
  };
}
