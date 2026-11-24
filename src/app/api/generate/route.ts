import { z } from "zod";
import { fail, ok, readJson, requireUser } from "@/lib/api";
import { encodeMp3, encodeWav } from "@/lib/audio";
import { clipDTO } from "@/lib/clips";
import { prisma } from "@/lib/db";
import { MAX_SCRIPT, PLANS, STYLES, type StyleId } from "@/lib/plans";
import { rateLimit } from "@/lib/rate-limit";
import { hasPauses, stripPauses } from "@/lib/script";
import { clipKey, save } from "@/lib/storage";
import { render, VoiceUnavailable } from "@/lib/tts";
import { getUsage } from "@/lib/usage";

export const runtime = "nodejs";
// Long scripts take a while to speak. 300 s fits Vercel's Fluid compute limit on every plan.
export const maxDuration = 300;

const Body = z.object({
  voice: z.string().min(1, "Pick a voice first."),
  text: z
    .string()
    .trim()
    .min(1, "Type or paste a script first, or tap “Try sample text”.")
    .max(MAX_SCRIPT, `Scripts can be up to ${MAX_SCRIPT.toLocaleString()} characters. Split it into parts.`),
  speed: z.number().min(0.75).max(1.25).default(1),
  style: z.enum(STYLES.map((s) => s.id) as [StyleId, ...StyleId[]]).default("natural"),
});

export async function POST(req: Request) {
  const a = await requireUser();
  if ("error" in a) return a.error;
  const { user } = a;
  const plan = PLANS[user.plan];

  const limit = rateLimit(`gen:${user.id}`, plan.priority ? 20 : 8, 60_000);
  if (!limit.ok) return fail(429, `You're generating quickly. Try again in ${limit.retryAfter} seconds.`);

  const r = await readJson(req, Body);
  if ("error" in r) return r.error;
  let { text, style } = r.data;
  const { speed } = r.data;
  const notices: string[] = [];

  const voice = await prisma.voice.findUnique({ where: { slug: r.data.voice } });
  if (!voice || !voice.active) return fail(404, "That voice is no longer available. Pick another.");
  if (voice.premium && !plan.premiumVoices) {
    return fail(402, `${voice.name} is a premium voice. Upgrade to use it, or pick a standard voice.`, { upgrade: true });
  }
  if (style !== "natural" && !plan.styles) {
    style = "natural";
    notices.push("Style presets are on paid plans, so we used Natural.");
  }
  if (hasPauses(text) && !plan.pauses) {
    text = stripPauses(text);
    notices.push("Pause markers are on paid plans, so we read straight through.");
  }

  const chars = text.length;
  const usage = await getUsage(user.id, user.plan);
  if (chars > usage.left) {
    const resets = new Date(usage.resetsAt).toLocaleDateString("en-NG", { day: "numeric", month: "long" });
    return fail(
      402,
      usage.left === 0
        ? `You've used this month's allowance. It resets on ${resets}.`
        : `This script needs ${chars.toLocaleString()} characters but you have ${usage.left.toLocaleString()} left. Shorten it, or upgrade.`,
      { upgrade: true, resetsAt: usage.resetsAt },
    );
  }

  let rendered;
  try {
    rendered = await render(voice, text, { speed, style });
  } catch (e) {
    if (e instanceof VoiceUnavailable) return fail(503, e.message);
    console.error("[generate]", voice.slug, e);
    return fail(502, "The voice engine didn't respond. Your allowance wasn't used — please try again.");
  }

  const clip = await prisma.clip.create({
    data: {
      userId: user.id,
      voiceId: voice.id,
      text,
      chars,
      speed,
      style,
      durationMs: rendered.durationMs,
      peaks: rendered.peaks,
      engine: rendered.engine,
      expiresAt: new Date(Date.now() + plan.keepDays * 86_400_000),
    },
    include: { voice: true },
  });
  try {
    await Promise.all([
      save(clipKey(clip.id, "mp3"), encodeMp3(rendered.samples), "audio/mpeg"),
      save(clipKey(clip.id, "wav"), encodeWav(rendered.samples), "audio/wav"),
    ]);
  } catch (e) {
    await prisma.clip.delete({ where: { id: clip.id } });
    console.error("[generate:save]", e);
    return fail(500, "We couldn't save your audio. Your allowance wasn't used — please try again.");
  }

  return ok({ clip: clipDTO(clip), usage: await getUsage(user.id, user.plan), notices });
}
