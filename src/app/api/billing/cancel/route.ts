import { z } from "zod";
import { ok, readJson, requireUser } from "@/lib/api";
import { prisma } from "@/lib/db";

/** Plans don't auto-charge, so "cancel" stops renewal reminders; access runs to planEndsAt. */
export async function POST(req: Request) {
  const a = await requireUser();
  if ("error" in a) return a.error;
  const r = await readJson(req, z.object({ cancelled: z.boolean() }));
  if ("error" in r) return r.error;
  await prisma.user.update({ where: { id: a.user.id }, data: { planCancelled: r.data.cancelled } });
  return ok({ ok: true });
}
