import { findGttsVoice } from "@/lib/catalog";
import { AUDIO_TYPES } from "@/lib/clips";
import { sampleAudioTextFor } from "@/lib/script";
import { synthesize } from "@/lib/speech";
import { read, sampleKey, save, serveAudio } from "@/lib/storage";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Generating the same sample twice at once wastes credit: share the in-flight job. */
const inflight = new Map<string, Promise<Buffer | null>>();

/**
 * Public, short sample per standard voice returned by the API. Made once on the backend
 * with the service API key (CONTENTVOICE_SAMPLE_API_KEY), stored, then served with long caching.
 */
export async function GET(
  req: Request,
  ctx: { params: Promise<{ slug: string }> },
) {
  const { slug } = await ctx.params;
  const voice = await findGttsVoice(slug);
  if (!voice) return new Response("Not found", { status: 404 });

  const key = sampleKey(voice.slug);
  let data = await read(key);
  if (!data) {
    const apiKey = process.env.CONTENTVOICE_SAMPLE_API_KEY;
    if (!apiKey)
      return new Response("Sample not available yet", { status: 404 });
    let job = inflight.get(key);
    if (!job) {
      job = (async () => {
        const r = await synthesize(
          { engine: "gtts", text: sampleAudioTextFor(voice.languageCode), language: voice.languageCode, tld: voice.tld, speed: 1, preview: true },
          { apiKey },
        );
        if (!r.ok) {
          console.error("[sample]", slug, r.status, r.error);
          return null;
        }
        await save(key, r.speech.audio, AUDIO_TYPES.mp3);
        return r.speech.audio;
      })().finally(() => inflight.delete(key));
      inflight.set(key, job);
    }
    data = await job;
    if (!data) return new Response("Sample unavailable", { status: 503 });
  }
  return serveAudio(req, key, "audio/mpeg", {
    data,
    cache: "public, max-age=86400, stale-while-revalidate=604800",
  });
}
