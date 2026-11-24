import { z } from "zod";
import { fail, ok, readJson } from "@/lib/api";
import { checkPassword } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { createSession } from "@/lib/session";

const Body = z.object({
  email: z.string().trim().toLowerCase().email("Enter an email like name@example.com."),
  password: z.string().min(1, "Enter your password."),
});

export async function POST(req: Request) {
  const r = await readJson(req, Body);
  if ("error" in r) return r.error;
  const { email, password } = r.data;
  if (!rateLimit(`login:${email}`, 8, 15 * 60 * 1000).ok) {
    return fail(429, "Too many attempts. Wait 15 minutes, or reset your password.");
  }
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user?.passwordHash || !(await checkPassword(password, user.passwordHash))) {
    return fail(401, "That email and password don't match. Try again or reset your password.", { field: "password" });
  }
  await prisma.user.update({ where: { id: user.id }, data: { lastSeenAt: new Date() } });
  await createSession(user.id);
  return ok({ ok: true });
}
