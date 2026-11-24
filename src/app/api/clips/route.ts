import { fail, ok, requireUser } from "@/lib/api";
import { clipDTO } from "@/lib/clips";
import { prisma } from "@/lib/db";
import { PLANS } from "@/lib/plans";
import { clipKey, remove } from "@/lib/storage";

/** History (paid plans). Free plans get the latest clip only, so the studio can restore it. */
export async function GET(req: Request) {
  const a = await requireUser();
  if ("error" in a) return a.error;
  const paid = PLANS[a.user.plan].history;
  const q = new URL(req.url).searchParams.get("q")?.trim();
  const clips = await prisma.clip.findMany({
    where: {
      userId: a.user.id,
      expiresAt: { gt: new Date() },
      ...(q ? { text: { contains: q, mode: "insensitive" as const } } : {}),
    },
    include: { voice: true },
    orderBy: { createdAt: "desc" },
    take: paid ? 100 : 1,
  });
  return ok({ clips: clips.map(clipDTO), locked: !paid });
}

export async function DELETE(req: Request) {
  const a = await requireUser();
  if ("error" in a) return a.error;
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return fail(400, "Missing clip.");
  const clip = await prisma.clip.findUnique({ where: { id } });
  if (!clip || clip.userId !== a.user.id) return fail(404, "That clip is already gone.");
  // Keep the row (it still counts toward this month's usage) but expire it and drop the files.
  await prisma.clip.update({ where: { id }, data: { expiresAt: new Date() } });
  await remove(clipKey(id, "mp3"), clipKey(id, "wav"));
  return ok({ ok: true });
}
