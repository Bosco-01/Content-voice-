import { z } from "zod";
import { fail, ok, readJson } from "@/lib/api";
import { finishPasswordReset, startPasswordReset } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { createSession } from "@/lib/session";

const Request_ = z.object({ email: z.string().trim().toLowerCase().email("Enter an email like name@example.com.") });
const Confirm = z.object({
  token: z.string().min(20, "This link is incomplete. Ask for a new one."),
  password: z.string().min(8, "Use at least 8 characters for your password.").max(200),
});

/** POST {email} → sends a reset link.  PUT {token,password} → sets the password and signs in. */
export async function POST(req: Request) {
  const r = await readJson(req, Request_);
  if ("error" in r) return r.error;
  if (!rateLimit(`reset:${r.data.email}`, 3, 60 * 60 * 1000).ok) return fail(429, "We've sent a few links already. Check your inbox and spam folder.");
  try {
    await startPasswordReset(r.data.email);
  } catch (e) {
    console.error("[reset]", e);
    return fail(502, "We couldn't send the email right now. Please try again in a minute.");
  }
  return ok({ ok: true });
}

export async function PUT(req: Request) {
  const r = await readJson(req, Confirm);
  if ("error" in r) return r.error;
  const userId = await finishPasswordReset(r.data.token, r.data.password);
  if (!userId) return fail(400, "This link has expired or was already used. Ask for a new one.");
  await createSession(userId);
  return ok({ ok: true });
}
