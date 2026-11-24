import { fail, ok, requireUser } from "@/lib/api";
import { prisma } from "@/lib/db";

type Ctx = { params: Promise<{ slug: string }> };

async function voiceFor(ctx: Ctx) {
  const { slug } = await ctx.params;
  return prisma.voice.findUnique({ where: { slug } });
}

export async function POST(_req: Request, ctx: Ctx) {
  const a = await requireUser();
  if ("error" in a) return a.error;
  const voice = await voiceFor(ctx);
  if (!voice) return fail(404, "That voice no longer exists.");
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
  const voice = await voiceFor(ctx);
  if (!voice) return fail(404, "That voice no longer exists.");
  await prisma.favourite.deleteMany({ where: { userId: a.user.id, voiceId: voice.id } });
  return ok({ favourite: false });
}
