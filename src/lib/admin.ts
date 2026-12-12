import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { api, type ApiResult } from "./cvapi";

/**
 * Admin sessions. On the ContentVoice backend, admins are separate accounts with their own
 * login (/api/admin/login) and token, so the admin panel keeps its own signed cookie.
 */
export const ADMIN_COOKIE = "cv_admin";
export const ADMIN_AUD = "cv-admin";

export type AdminInfo = { email: string; name: string; superadmin: boolean };

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 16) throw new Error("AUTH_SECRET must be set (16+ chars)");
  return new TextEncoder().encode(s);
}

export async function createAdminSession(token: string, expiresInSec: number, info: AdminInfo) {
  const maxAge = Math.max(60, Math.min(expiresInSec - 30, 60 * 60 * 12));
  const jwt = await new SignJWT({ bt: token, em: info.email, nm: info.name, su: info.superadmin })
    .setProtectedHeader({ alg: "HS256" })
    .setAudience(ADMIN_AUD)
    .setIssuedAt()
    .setExpirationTime(`${maxAge}s`)
    .sign(secret());
  (await cookies()).set(ADMIN_COOKIE, jwt, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge });
}

export async function destroyAdminSession() {
  (await cookies()).delete(ADMIN_COOKIE);
}

/** The signed-in admin (from the cookie only; the backend still checks every call). */
export const readAdmin = cache(async (): Promise<(AdminInfo & { token: string }) | null> => {
  const raw = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!raw) return null;
  try {
    const { payload } = await jwtVerify(raw, secret(), { audience: ADMIN_AUD });
    if (typeof payload.bt !== "string") return null;
    return { token: payload.bt, email: String(payload.em ?? ""), name: String(payload.nm ?? ""), superadmin: payload.su === true };
  } catch {
    return null;
  }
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
