import { encodeMp3 } from "@/lib/audio";
import { prisma } from "@/lib/db";
import { read, sampleKey, save, serveAudio } from "@/lib/storage";
import { isDemoEngine, render } from "@/lib/tts";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Generating the same sample twice at once wastes provider credit: share the in-flight job. */
const inflight = new Map<string, Promise<Buffer>>();

/**
 * Public, short (5–10 s) sample per voice (PRD VL-2, LC-2).
 * Rendered once on first request, stored, then served with long caching.
 */
export async function GET(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const voice = await prisma.voice.findUnique({ where: { slug } });
  if (!voice || !voice.active) return new Response("Not found", { status: 404 });

  // Demo-engine samples live under a separate name so real samples replace them once keys arrive.
  const key = sampleKey(isDemoEngine(voice) ? `${slug}.demo` : slug);
  let data = await read(key);
  if (!data) {
    let job = inflight.get(key);
    if (!job) {
      job = (async () => {
        const out = await render(voice, voice.sampleText, { speed: 1, style: "natural" });
        const mp3 = Buffer.from(encodeMp3(out.samples));
        await save(key, mp3, "audio/mpeg");
        return mp3;
      })().finally(() => inflight.delete(key));
      inflight.set(key, job);
    }
    try {
      data = await job;
    } catch (e) {
      console.error("[sample]", slug, e);
      return new Response("Sample unavailable", { status: 503 });
    }
  }
  return serveAudio(req, key, "audio/mpeg", { data, cache: "public, max-age=86400, stale-while-revalidate=604800" });
}
