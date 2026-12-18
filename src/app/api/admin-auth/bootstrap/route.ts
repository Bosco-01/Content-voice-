import { z } from "zod";
import { fail, ok, readJson } from "@/lib/api";
import { api } from "@/lib/cvapi";
import { rateLimit } from "@/lib/rate-limit";

const Body = z.object({
  full_name: z.string().trim().min(1, "Enter your full name.").max(200, "Keep the name under 200 characters."),
  email: z.string().trim().toLowerCase().email("Enter an email like name@example.com."),
  password: z.string().min(12, "Use at least 12 characters for the admin password.").max(128),
});

/** Creates the first super admin when the backend has none yet (POST /api/admin/bootstrap). */
export async function POST(req: Request) {
  const r = await readJson(req, Body);
  if ("error" in r) return r.error;
  const { full_name, email, password } = r.data;
  if (!rateLimit(`admin-bootstrap:${email}`, 5, 15 * 60 * 1000).ok) return fail(429, "Too many attempts. Wait 15 minutes and try again.");

  const res = await api("/api/admin/bootstrap", { json: { full_name, email, password } });
  if (!res.ok) return fail(res.status, res.error);
  return ok({ ok: true });
}
