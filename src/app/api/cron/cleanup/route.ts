import { prisma } from "@/lib/db";
import { clipKey, remove } from "@/lib/storage";

export const runtime = "nodejs";

export const maxDuration = 300;

/**
 * Daily job:
 *  - Vercel Cron (vercel.json) calls it with "Authorization: Bearer $CRON_SECRET"
 *  - elsewhere: GET /api/cron/cleanup?key=CRON_SECRET
 * It deletes audio of expired clips (rows stay for history and analytics).
 * Plans and renewals now live on the ContentVoice backend, so there are no reminders here.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const key = new URL(req.url).searchParams.get("key") ?? req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!secret || key !== secret) return new Response("Forbidden", { status: 403 });

  const expired = await prisma.clip.findMany({
    where: { expiresAt: { lt: new Date(), gt: new Date(Date.now() - 3 * 86_400_000) } },
    select: { id: true },
    take: 2000,
  });
  for (let i = 0; i < expired.length; i += 200) {
    await remove(...expired.slice(i, i + 200).flatMap((c) => [clipKey(c.id, "mp3"), clipKey(c.id, "wav")]));
  }
  return Response.json({ filesRemoved: expired.length });
}
