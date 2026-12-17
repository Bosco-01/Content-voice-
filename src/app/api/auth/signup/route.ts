import { z } from "zod";
import { fail, ok, readJson } from "@/lib/api";
import { api, fullNameFor, type RegisterResult } from "@/lib/cvapi";
import { rateLimit } from "@/lib/rate-limit";
import { signIn } from "@/lib/signin";

const Body = z.object({
  email: z.string().trim().toLowerCase().email("Enter an email like name@example.com."),
  password: z.string().min(8, "Use at least 8 characters for your password.").max(128, "Passwords can be up to 128 characters."),
  name: z.string().trim().max(80).optional(),
});

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? "local";
  if (!rateLimit(`signup:${ip}`, 10, 60 * 60 * 1000).ok) return fail(429, "Too many sign-ups from here. Please try again later.");
  const r = await readJson(req, Body);
  if ("error" in r) return r.error;
  const { email, password, name } = r.data;

  const reg = await api<RegisterResult>("/api/v1/auth/register", { json: { full_name: fullNameFor(name, email), email, password } });
  if (!reg.ok) {
    if (reg.status === 409 || /already|exists|registered/i.test(reg.error)) {
      return fail(409, "There's already an account with this email. Log in instead.", { field: "email", action: "login" });
    }
    return fail(reg.status === 422 ? 400 : reg.status, reg.error);
  }
  // Newer backend: the account is created unverified and a 6-digit code is emailed.
  if (reg.data?.verification_required) {
    return ok({
      ok: true,
      verification_required: true,
      email,
      message: reg.data.message ?? "Account created. Check your email for the six-digit verification code.",
    });
  }
  const err = await signIn(email, password);
  if (err?.verifyRequired) return ok({ ok: true, verification_required: true, email });
  if (err) return fail(err.status, `Your account was created, but we couldn't sign you in: ${err.error}`);
  return ok({ ok: true });
}
