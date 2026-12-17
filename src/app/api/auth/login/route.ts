import { z } from "zod";
import { fail, ok, readJson } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { signIn } from "@/lib/signin";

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
  const err = await signIn(email, password);
  if (err) {
    if (err.verifyRequired) return fail(err.status, err.error, { verify_required: true, email });
    return fail(err.status, err.error, err.status === 401 ? { field: "password" } : undefined);
  }
  return ok({ ok: true });
}
