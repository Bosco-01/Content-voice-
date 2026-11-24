import { z } from "zod";
import { fail, ok, readJson } from "@/lib/api";
import { hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { createSession } from "@/lib/session";

const Body = z.object({
  email: z.string().trim().toLowerCase().email("Enter an email like name@example.com."),
  password: z.string().min(8, "Use at least 8 characters for your password.").max(200),
  name: z.string().trim().max(80).optional(),
});

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? "local";
  if (!rateLimit(`signup:${ip}`, 10, 60 * 60 * 1000).ok) return fail(429, "Too many sign-ups from here. Please try again later.");
  const r = await readJson(req, Body);
  if ("error" in r) return r.error;
  const { email, password, name } = r.data;

  if (await prisma.user.findUnique({ where: { email } })) {
    return fail(409, "There's already an account with this email. Log in instead.", { field: "email", action: "login" });
  }
  const user = await prisma.user.create({ data: { email, name: name || null, passwordHash: await hashPassword(password) } });
  await createSession(user.id);
  return ok({ ok: true });
}
