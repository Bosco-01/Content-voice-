import { AUDIO_TYPES, clipFormats } from "@/lib/clips";
import { prisma } from "@/lib/db";
import { currentUser } from "@/lib/session";
import { clipKey, serveAudio } from "@/lib/storage";

export const runtime = "nodejs";

/** Streams (Range-aware) or downloads a clip. Only its owner can fetch it. */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return new Response("Please log in.", { status: 401 });
  const { id } = await ctx.params;
  const clip = await prisma.clip.findUnique({ where: { id }, include: { voice: true } });
  if (!clip || clip.userId !== user.id) return new Response("Not found", { status: 404 });
  if (clip.expiresAt < new Date()) return new Response("This clip has expired.", { status: 410 });

  const url = new URL(req.url);
  const stored = clipFormats(clip);
  const asked = url.searchParams.get("format");
  const format = stored.find((f) => f === asked) ?? stored[0];
  const download = url.searchParams.get("download") === "1";
  const name = `contentvoice-${clip.voice.slug}-${clip.createdAt.toISOString().slice(0, 10)}.${format}`;
  return serveAudio(req, clipKey(clip.id, format), AUDIO_TYPES[format], { downloadName: download ? name : undefined });
}
