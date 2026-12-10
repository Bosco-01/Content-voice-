import { z } from "zod";
import { fail, ok, readJson, requireUser } from "@/lib/api";
import { api } from "@/lib/cvapi";

const Body = z.object({
  current: z.string().min(1, "Enter your current password."),
  next: z.string().min(8, "Use at least 8 characters for your new password.").max(128, "Passwords can be up to 128 characters."),
});

export async function POST(req: Request) {
  const a = await requireUser();
  if ("error" in a) return a.error;
  const r = await readJson(req, Body);
  if ("error" in r) return r.error;
  const res = await api("/api/v1/auth/password/change", { token: a.user.token, json: { current_password: r.data.current, new_password: r.data.next } });
  if (!res.ok) {
    if (res.status === 400 || res.status === 401 || res.status === 403) return fail(400, "Your current password isn't right.", { field: "current" });
    return fail(res.status, res.error);
  }
  return ok({ ok: true });
}
