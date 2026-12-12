import { z } from "zod";
import { fail, ok, readJson } from "@/lib/api";
import { adminInfoFrom, createAdminSession } from "@/lib/admin";
import { api } from "@/lib/cvapi";
import { rateLimit } from "@/lib/rate-limit";

const Body = z.object({
  email: z.string().trim().toLowerCase().email("Enter an email like name@example.com."),
  password: z.string().min(1, "Enter your password.").max(128),
});

export async function POST(req: Request) {
  const r = await readJson(req, Body);
  if ("error" in r) return r.error;
  const { email, password } = r.data;
  if (!rateLimit(`admin-login:${email}`, 5, 15 * 60 * 1000).ok) return fail(429, "Too many attempts. Wait 15 minutes and try again.");

  const res = await api<Record<string, unknown>>("/api/admin/login", { json: { email, password } });
  if (!res.ok) {
    if (res.status === 400 || res.status === 401 || res.status === 403 || res.status === 404) return fail(401, "That email and password don't match an admin account.", { field: "password" });
    return fail(res.status, res.error);
  }
  const d = res.data ?? {};
  const token = (d.access_token ?? d.token) as string | undefined;
  if (!token) return fail(502, "The admin login didn't return a session. Please try again.");
  const me = await api("/api/admin/me", { token });
  await createAdminSession(token, Number(d.expires_in) || 3600, adminInfoFrom(me.ok ? me.data : d, email), typeof d.refresh_token === "string" ? d.refresh_token : undefined);
  return ok({ ok: true });
}
