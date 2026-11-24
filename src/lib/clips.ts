import "server-only";
import type { Clip, Voice } from "@prisma/client";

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
  mp3Url: string;
  wavUrl: string;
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
    mp3Url: `/api/clips/${c.id}/audio?format=mp3&download=1`,
    wavUrl: `/api/clips/${c.id}/audio?format=wav&download=1`,
  };
}
