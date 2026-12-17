import { z } from "zod";
import { fail, ok, readJson } from "@/lib/api";
import { api } from "@/lib/cvapi";
import { rateLimit } from "@/lib/rate-limit";

const Body = z.object({ email: z.string().trim().toLowerCase().email("Enter an email like name@example.com.") });

/** POST {email} → asks the backend to resend the email-verification code. */
export async function POST(req: Request) {
  const r = await readJson(req, Body);
  if ("error" in r) return r.error;
  const { email } = r.data;
  if (!rateLimit(`resend:${email}`, 3, 15 * 60 * 1000).ok) {
    return fail(429, "We've sent a few codes already. Check your inbox and spam folder.");
  }
  const res = await api("/api/v1/auth/email/resend", { json: { email } });
  if (!res.ok && res.status >= 500) {
    return fail(502, "We couldn't send the email right now. Please try again in a minute.");
  }
  if (!res.ok && res.status === 429) {
    return fail(429, "We've sent a few codes already. Check your inbox and spam folder.");
  }
  // Same answer whether or not the account exists, so emails can't be probed.
  return ok({ ok: true });
}
