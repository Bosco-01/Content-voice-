import { z } from "zod";
import { fail, ok, readJson } from "@/lib/api";
import { api } from "@/lib/cvapi";
import { rateLimit } from "@/lib/rate-limit";
import { signIn } from "@/lib/signin";

const email = z.string().trim().toLowerCase().email("Enter an email like name@example.com.");
const Start = z.object({ email });
const Confirm = z.object({
  email,
  code: z.string().trim().min(1, "Enter the code from the email.").max(256),
  password: z.string().min(8, "Use at least 8 characters for your password.").max(128, "Passwords can be up to 128 characters."),
});

/** POST {email} → the backend emails a reset code.  PUT {email,code,password} → sets the password and signs in. */
export async function POST(req: Request) {
  const r = await readJson(req, Start);
  if ("error" in r) return r.error;
  if (!rateLimit(`reset:${r.data.email}`, 3, 60 * 60 * 1000).ok) return fail(429, "We've sent a few codes already. Check your inbox and spam folder.");
  const res = await api("/api/v1/auth/password/forgot", { json: { email: r.data.email } });
  // Unknown emails get the same answer, so accounts can't be probed.
  if (!res.ok && res.status >= 500) return fail(502, "We couldn't send the email right now. Please try again in a minute.");
  return ok({ ok: true });
}

export async function PUT(req: Request) {
  const r = await readJson(req, Confirm);
  if ("error" in r) return r.error;
  const { email, code, password } = r.data;
  if (!rateLimit(`reset-code:${email}`, 8, 15 * 60 * 1000).ok) return fail(429, "Too many tries. Ask for a new code in 15 minutes.");
  const res = await api("/api/v1/auth/password/reset", { json: { email, code, new_password: password } });
  if (!res.ok) {
    if (res.status < 500) return fail(400, "That code is wrong or has expired. Check the email or ask for a new code.", { field: "code" });
    return fail(res.status, res.error);
  }
  const err = await signIn(email, password);
  if (err) return fail(err.status, `Your password was changed. Please log in. (${err.error})`);
  return ok({ ok: true });
}
