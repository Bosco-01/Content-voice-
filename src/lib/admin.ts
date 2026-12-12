import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { api, type ApiResult } from "./cvapi";
import { ADMIN_COOKIE, cookieOptions, readSessionValue, signSession } from "./session-cookie";

/**
 * Admin sessions. On the ContentVoice backend, admins are separate accounts with their own
 * login (/api/admin/login) and token, so the admin panel keeps its own signed cookie.
 */
export { ADMIN_COOKIE };

export type AdminInfo = { email: string; name: string; superadmin: boolean };

export async function createAdminSession(token: string, expiresInSec: number, info: AdminInfo, refreshToken?: string) {
  const { value, maxAge } = await signSession("admin", { bt: token, rt: refreshToken, em: info.email, nm: info.name, su: info.superadmin }, expiresInSec);
  (await cookies()).set(ADMIN_COOKIE, value, cookieOptions(maxAge));
}

export async function destroyAdminSession() {
  (await cookies()).delete(ADMIN_COOKIE);
}

/** The signed-in admin (from the cookie only; the backend still checks every call). */
export const readAdmin = cache(async (): Promise<(AdminInfo & { token: string }) | null> => {
  const s = await readSessionValue("admin", (await cookies()).get(ADMIN_COOKIE)?.value);
  return s ? { token: s.bt, email: String(s.em ?? ""), name: String(s.nm ?? ""), superadmin: s.su === true } : null;
});

/** Calls the backend admin API (/api/admin/...) as the signed-in admin. */
export async function adminApi<T = unknown>(path: string, o: Parameters<typeof api>[1] = {}): Promise<ApiResult<T>> {
  const admin = await readAdmin();
  if (!admin) return { ok: false, status: 401, error: "Please sign in to the admin panel." };
  return api<T>(`/api/admin${path}`, { ...o, token: admin.token });
}

/** Pulls the list out of a list response, whatever the backend calls it. */
export function rowsOf(data: unknown): Record<string, unknown>[] {
  if (Array.isArray(data)) return data as Record<string, unknown>[];
  if (data && typeof data === "object") {
    for (const v of Object.values(data as Record<string, unknown>)) if (Array.isArray(v)) return v as Record<string, unknown>[];
  }
  return [];
}

export function totalOf(data: unknown): number | null {
  const p = (data as { pagination?: { total?: number }; total?: number } | null) ?? null;
  return p?.pagination?.total ?? p?.total ?? null;
}

/** Reads name/email/superadmin from an admin object, whatever its shape. */
export function adminInfoFrom(d: unknown, fallbackEmail: string): AdminInfo {
  const o = (d && typeof d === "object" ? ((d as Record<string, unknown>).admin ?? d) : {}) as Record<string, unknown>;
  return {
    email: String(o.email ?? fallbackEmail),
    name: String(o.full_name ?? o.name ?? ""),
    superadmin: o.is_superadmin === true || o.role === "superadmin",
  };
}
