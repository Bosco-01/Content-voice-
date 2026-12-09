import { fail, ok, requireUser } from "@/lib/api";
import { api } from "@/lib/cvapi";

/** POST → issues a new developer API key (shown once).  DELETE → revokes the current key. */
export async function POST() {
  const a = await requireUser();
  if ("error" in a) return a.error;
  const r = await api<{ api_key?: string; key?: string }>("/api/v1/auth/api-key/rotate", { method: "POST", token: a.user.token });
  if (!r.ok) return fail(r.status, r.error);
  const key = r.data?.api_key ?? r.data?.key;
  if (!key) return fail(502, "The new key didn't come back. Please try again.");
  return ok({ key });
}

export async function DELETE() {
  const a = await requireUser();
  if ("error" in a) return a.error;
  const r = await api("/api/v1/auth/api-key/revoke", { method: "POST", token: a.user.token });
  if (!r.ok) return fail(r.status, r.error);
  return ok({ ok: true });
}
