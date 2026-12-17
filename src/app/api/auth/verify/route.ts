import { z } from "zod";
import { fail, ok, readJson } from "@/lib/api";
import { api } from "@/lib/cvapi";
import { rateLimit } from "@/lib/rate-limit";

const Body = z.object({
  email: z.string().trim().toLowerCase().email("Enter an email like name@example.com."),
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code from the email."),
});

/** POST {email, code} → confirms the emailed verification code with the backend. */
export async function POST(req: Request) {
  const r = await readJson(req, Body);
  if ("error" in r) return r.error;
  const { email, code } = r.data;
  if (!rateLimit(`verify-code:${email}`, 10, 15 * 60 * 1000).ok) {
    return fail(429, "Too many tries. Wait a few minutes or send a new code.");
  }
  const res = await api("/api/v1/auth/email/verify", { json: { email, code } });
  if (!res.ok) {
    if (res.status >= 400 && res.status < 500 && res.status !== 429) {
      return fail(400, "That code is wrong or has expired. Check the email or send a new code.");
    }
    return fail(res.status === 429 ? 429 : res.status, res.error);
  }
  return ok({ ok: true });
}
