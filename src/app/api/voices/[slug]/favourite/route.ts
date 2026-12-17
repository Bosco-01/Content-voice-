import { fail, ok, requireUser } from "@/lib/api";
import { prisma } from "@/lib/db";
import { ensureFavouriteVoice } from "@/lib/voices";

type Ctx = { params: Promise<{ slug: string }> };

export async function POST(_req: Request, ctx: Ctx) {
  const a = await requireUser();
  if ("error" in a) return a.error;
  const { slug } = await ctx.params;
  const voice = await ensureFavouriteVoice(slug, a.user.token);
  if (!voice) return fail(404, "That voice isn't available in the API catalogue.");
  await prisma.favourite.upsert({
    where: { userId_voiceId: { userId: a.user.id, voiceId: voice.id } },
    create: { userId: a.user.id, voiceId: voice.id },
    update: {},
  });
  return ok({ favourite: true });
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const a = await requireUser();
  if ("error" in a) return a.error;
  const { slug } = await ctx.params;
  const voice = await prisma.voice.findUnique({ where: { slug } });
  if (!voice) return ok({ favourite: false });
  await prisma.favourite.deleteMany({ where: { userId: a.user.id, voiceId: voice.id } });
  return ok({ favourite: false });
}
