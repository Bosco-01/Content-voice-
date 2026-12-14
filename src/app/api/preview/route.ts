import { z } from "zod";
import { fail, readJson, requireUser } from "@/lib/api";
import { validAccent } from "@/lib/catalog";
import { api, API_BASE } from "@/lib/cvapi";
import { prisma } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { stripPauses } from "@/lib/script";

export const runtime = "nodejs";
export const maxDuration = 120;

const Body = z.object({
  voice: z.string().min(1, "Pick a voice first."),
  text: z.string().trim().min(1, "Type or paste a script first.").max(20_000),
  language: z.string().min(2).max(16).optional(),
  tld: z.string().min(2).max(20).optional(),
});

type Preview = { url?: string; preview_duration_seconds?: number; tokens_charged?: number };

/**
 * A short, free listen of a standard voice reading the script (the backend's preview:
 * the first few seconds, no tokens). Returns the MP3 itself; nothing is stored.
 */
export async function POST(req: Request) {
  const a = await requireUser();
  if ("error" in a) return a.error;
  const limit = rateLimit(`preview:${a.user.id}`, 6, 60_000);
  if (!limit.ok) return fail(429, `Too many previews. Try again in ${limit.retryAfter} seconds.`);
  const r = await readJson(req, Body);
  if ("error" in r) return r.error;

  const voice = await prisma.voice.findUnique({ where: { slug: r.data.voice } });
  if (!voice || !voice.active || voice.engine === "clone") return fail(400, "Previews are for standard voices.");
  let language = "en";
  let tld = voice.engineVoice || "com.ng";
  if (r.data.language && r.data.tld && (r.data.language !== "en" || r.data.tld !== tld)) {
    if (!(await validAccent(r.data.language, r.data.tld))) return fail(400, "That language or accent isn't available. Pick another.");
    language = r.data.language;
    tld = r.data.tld;
  }

  const p = await api<Preview>("/api/v1/user/gtts/speech/preview", { token: a.user.token, json: { text: stripPauses(r.data.text), language, tld }, idempotent: true, timeoutMs: 90_000 });
  if (!p.ok) return fail(p.status === 401 ? 401 : p.status >= 500 ? 502 : p.status, p.error);
  const url = p.data?.url;
  if (!url) return fail(502, "The preview didn't come back. Please try again.");
  const abs = url.startsWith("/") ? `${API_BASE}${url}` : url;
  const audio = await fetch(abs, { cache: "no-store", signal: AbortSignal.timeout(30_000) }).catch(() => null);
  if (!audio?.ok) return fail(502, "The preview didn't come back. Please try again.");
  return new Response(await audio.arrayBuffer(), {
    headers: {
      "Content-Type": audio.headers.get("content-type") || "audio/mpeg",
      "Cache-Control": "no-store",
      "X-Preview-Seconds": String(p.data?.preview_duration_seconds ?? ""),
    },
  });
}
