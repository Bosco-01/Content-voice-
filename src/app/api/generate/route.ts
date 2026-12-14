import { z } from "zod";
import { fail, ok, readJson, requireUser } from "@/lib/api";
import { countWords, limitsFor, planOf, voiceProfile } from "@/lib/backend";
import { ownedShopVoices, validAccent } from "@/lib/catalog";
import { AUDIO_TYPES, clipDTO } from "@/lib/clips";
import { api, type BackendUser } from "@/lib/cvapi";
import { prisma } from "@/lib/db";
import { PLANS } from "@/lib/plans";
import { rateLimit } from "@/lib/rate-limit";
import { hasPauses, stripPauses } from "@/lib/script";
import { EXPRESSIONS, synthesize, type Expression } from "@/lib/speech";
import { clipKey, save } from "@/lib/storage";
import { usageFrom } from "@/lib/usage";

export const runtime = "nodejs";
// Cloned voices can take a while. 300 s fits Vercel's Fluid compute limit on every plan.
export const maxDuration = 300;

// Vercel caps a response at 4.5 MB and base64 adds a third, so inline audio stays under 3 MB.
const INLINE_MAX = 3_000_000;

const Body = z.object({
  voice: z.string().min(1, "Pick a voice first."),
  text: z.string().trim().min(1, "Type or paste a script first, or tap “Try sample text”.").max(20_000, "That script is too long. Split it into parts."),
  speed: z.number().min(0.5).max(2).default(1),
  style: z.string().default("natural"),
  /** Standard voices only: read in another language / accent than the voice's own. */
  language: z.string().min(2).max(16).optional(),
  tld: z.string().min(2).max(20).optional(),
});

/** A voice bought in the voice shop is addressed as "shop-<backend id>". */
const SHOP = /^shop-(\d+)$/;

/** Clips need a voice row; a shop voice gets a hidden one (not listed in the catalogue). */
async function shopVoiceRow(id: number, name: string, gender: string) {
  const slug = `shop-${id}`;
  return prisma.voice.upsert({
    where: { slug },
    update: { name },
    create: { slug, name, language: "English", accent: "Voice shop", gender: gender || "Any", ageRange: "Adult", description: "Bought in the voice shop", tags: [], premium: true, engine: "clone", engineVoice: String(id), sampleText: "", active: false },
  });
}

export async function POST(req: Request) {
  const a = await requireUser();
  if ("error" in a) return a.error;
  const { user } = a;

  const limit = rateLimit(`gen:${user.id}`, user.plan === "FREE" ? 8 : 20, 60_000);
  if (!limit.ok) return fail(429, `You're generating quickly. Try again in ${limit.retryAfter} seconds.`);

  const r = await readJson(req, Body);
  if ("error" in r) return r.error;
  let { text } = r.data;
  const { speed } = r.data;
  const notices: string[] = [];

  const shopId = Number(SHOP.exec(r.data.voice)?.[1] ?? NaN);
  let voice;
  if (Number.isFinite(shopId)) {
    const owned = (await ownedShopVoices(user.token)).find((v) => v.id === shopId);
    if (!owned) return fail(403, "You haven't bought that voice yet. Get it in the voice shop on the Library page.");
    voice = await shopVoiceRow(shopId, owned.name, owned.gender);
  } else {
    voice = await prisma.voice.findUnique({ where: { slug: r.data.voice } });
    if (!voice || !voice.active) return fail(404, "That voice is no longer available. Pick another.");
  }
  const clone = voice.engine === "clone";
  const shop = Number.isFinite(shopId);

  let language = "en";
  let tld = voice.engineVoice || "com.ng";
  if (!clone && r.data.language && r.data.tld && (r.data.language !== "en" || r.data.tld !== tld)) {
    if (!(await validAccent(r.data.language, r.data.tld))) return fail(400, "That language or accent isn't available. Pick another.");
    language = r.data.language;
    tld = r.data.tld;
  }

  if (hasPauses(text)) {
    text = stripPauses(text);
    notices.push("Pause markers aren't supported yet, so we read straight through.");
  }

  const limits = limitsFor(user, await planOf(user));
  const words = countWords(text);
  const maxWords = clone ? limits.cloneWords : limits.gttsWords;
  if (words > maxWords) {
    return fail(400, `Your ${limits.name} plan reads up to ${maxWords.toLocaleString()} words at a time and this script has ${words.toLocaleString()}. Shorten it or split it into parts.`, {
      upgrade: limits.free,
    });
  }
  const usage = usageFrom(user.quota);
  if (usage.left <= 0) {
    const resets = new Date(usage.resetsAt).toLocaleDateString("en-NG", { day: "numeric", month: "long" });
    return fail(402, `You've used all your ${usage.unit}. They top up on ${resets}, or you can upgrade now.`, { upgrade: true, resetsAt: usage.resetsAt });
  }

  if (clone && !shop) {
    if (!limits.cloneEnabled) return fail(402, `Your own voice isn't included in the ${limits.name} plan. Upgrade to use it.`, { upgrade: true });
    const status = await voiceProfile(user.token);
    if (status === "missing") return fail(409, "Record a short sample of your voice first, then try again.", { action: "voice-profile" });
    if (status === "processing") return fail(409, "Your voice is still being prepared. Try again in a minute.");
    if (status === "failed") return fail(409, "We couldn't use your voice recording. Upload a new one and try again.", { action: "voice-profile" });
  }
  const style = (EXPRESSIONS as readonly string[]).includes(r.data.style) ? (r.data.style as Expression) : "natural";

  const result = await synthesize(
    clone ? { engine: "clone", text, speed, expression: style, voiceId: shop ? shopId : undefined } : { engine: "gtts", text, language, tld, speed },
    { token: user.token },
  );
  if (!result.ok) {
    if (result.status === 401) return fail(401, "Your session has ended. Please log in again.");
    if (!clone && speed > 1.05 && result.status === 503) {
      return fail(503, "Faster reading isn't available on the server yet. Choose Normal speed and try again.");
    }
    const quota = result.status === 402 || /token|quota|insufficient|balance|units/i.test(result.error);
    return fail(result.status >= 500 ? 502 : result.status, result.error, quota ? { upgrade: true } : undefined);
  }
  const { speech } = result;

  const clip = await prisma.clip.create({
    data: {
      userId: user.id,
      voiceId: voice.id,
      text,
      chars: text.length,
      speed: clone ? speed : speed < 0.9 ? 0.75 : speed > 1.05 ? Math.min(2, speed) : 1,
      style: clone ? style : "natural",
      durationMs: speech.durationMs,
      peaks: speech.peaks,
      engine: speech.engine,
      formats: [speech.format],
      expiresAt: new Date(Date.now() + PLANS[user.plan].keepDays * 86_400_000),
    },
    include: { voice: true },
  });
  let dto = clipDTO(clip);
  try {
    await save(clipKey(clip.id, speech.format), speech.audio, AUDIO_TYPES[speech.format]);
  } catch (e) {
    // Storage is down or not set up (on Vercel: no private Blob store connected).
    // The tokens are already spent, so hand the audio straight back instead of losing it.
    console.error("[generate:save]", e);
    await prisma.clip.delete({ where: { id: clip.id } }).catch(() => {});
    if (speech.audio.byteLength > INLINE_MAX) {
      return fail(500, "Your audio was made but we couldn't save it, and it's too long to send back directly. Try a shorter script.");
    }
    dto = { ...dto, inline: { data: Buffer.from(speech.audio).toString("base64"), type: AUDIO_TYPES[speech.format] } };
    notices.push("We couldn't save this clip to your History, so download it now if you want to keep it.");
  }

  // The balance after this generation, straight from the backend.
  const me = await api<BackendUser>("/api/v1/auth/me", { token: user.token });
  return ok({ clip: dto, usage: usageFrom(me.ok && me.data ? me.data.quota : user.quota), notices });
}
