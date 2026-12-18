import { z } from "zod";
import { prisma } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { currentUser } from "@/lib/session";

const Body = z.object({
  name: z.string().regex(/^[a-z_]{2,40}$/),
  props: z.record(z.string(), z.union([z.string().max(200), z.number(), z.boolean(), z.null()])).optional(),
});

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? "local";
  if (!rateLimit(`ev:${ip}`, 120, 60_000).ok) return new Response(null, { status: 204 });
  try {
    const parsed = Body.safeParse(await req.json());
    if (parsed.success) {
      const user = await currentUser();
      await prisma.event.create({ data: { name: parsed.data.name, props: parsed.data.props ?? undefined, userId: user?.id } });
    }
  } catch {
    /* analytics never fails the client */
  }
  return new Response(null, { status: 204 });
}
