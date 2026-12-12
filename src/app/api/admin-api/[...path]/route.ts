import { fail, ok } from "@/lib/api";
import { destroyAdminSession, readAdmin } from "@/lib/admin";
import { api } from "@/lib/cvapi";

export const runtime = "nodejs";
export const maxDuration = 120;

/**
 * Pass-through to the backend admin API for the admin panel's buttons and forms:
 * /api/admin-api/users/4/status → /api/admin/users/4/status, as the signed-in admin.
 * The backend decides what each admin may do.
 */
async function forward(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const admin = await readAdmin();
  if (!admin) return fail(401, "Please sign in to the admin panel.");
  const { path } = await ctx.params;
  if (path.some((p) => p === ".." || p.includes("/"))) return fail(400, "Bad path.");
  const url = new URL(req.url);
  const target = `/api/admin/${path.map(encodeURIComponent).join("/")}${url.search}`;

  let json: unknown;
  let form: FormData | undefined;
  if (req.method !== "GET" && req.method !== "DELETE") {
    const type = req.headers.get("content-type") ?? "";
    if (type.includes("multipart/form-data")) form = await req.formData();
    else json = await req.json().catch(() => ({}));
  }
  const res = await api<unknown>(target, { method: req.method, token: admin.token, json, form, timeoutMs: 110_000 });
  if (!res.ok) {
    if (res.status === 401) {
      await destroyAdminSession();
      return fail(401, "Your admin session has ended. Please sign in again.", { relogin: true });
    }
    return fail(res.status, res.error);
  }
  return ok(res.data ?? { ok: true });
}

export { forward as GET, forward as POST, forward as PATCH, forward as DELETE };
