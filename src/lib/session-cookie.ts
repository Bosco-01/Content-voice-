import { SignJWT, jwtVerify } from "jose";

/**
 * Signed session cookies for app users (cv_session) and admins (cv_admin), plus the quiet token
 * refresh the proxy runs before each page or API request.
 *
 * Each cookie carries the backend access token (bt, ~24 h), its expiry (be) and the backend refresh
 * token (rt, ~30 days, single use). When the access token has under REFRESH_AHEAD left, the proxy
 * swaps the refresh token for a new pair, so people stay signed in for as long as they keep
 * coming back. No server-only imports here: proxy.ts uses this too.
 */
export const USER_COOKIE = "cv_session";
export const ADMIN_COOKIE = "cv_admin";
const AUD = { user: "cv", admin: "cv-admin" } as const;
const REFRESH_PATH = { user: "/api/v1/auth/refresh", admin: "/api/admin/refresh" } as const;
const REFRESH_AHEAD = 2 * 60 * 60; // seconds
const MAX_AGE = 60 * 60 * 24 * 30;

export type Kind = keyof typeof AUD;
export type SessionClaims = {
  /** Backend access token. */
  bt: string;
  /** When bt expires (unix seconds). */
  be?: number;
  /** Backend refresh token, if the backend gave one. */
  rt?: string;
  /** user: local user id. */
  sub?: string;
  /** admin: email, name, super admin. */
  em?: string;
  nm?: string;
  su?: boolean;
};

const API_BASE = (process.env.CONTENTVOICE_API_URL || "https://contentapi.lenhub.net").replace(/\/+$/, "");
const now = () => Math.floor(Date.now() / 1000);

function key() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 16) throw new Error("AUTH_SECRET must be set (16+ chars)");
  return new TextEncoder().encode(s);
}

/** Signs a cookie value. It lives as long as the refresh token can still renew it, else as long as the access token. */
export async function signSession(kind: Kind, claims: SessionClaims, expiresInSec: number) {
  const accessLeft = Math.max(60, expiresInSec - 30);
  const maxAge = claims.rt ? MAX_AGE : Math.min(accessLeft, MAX_AGE);
  const { sub, ...rest } = claims;
  let jwt = new SignJWT({ ...rest, be: now() + accessLeft }).setProtectedHeader({ alg: "HS256" }).setAudience(AUD[kind]).setIssuedAt().setExpirationTime(`${maxAge}s`);
  if (sub) jwt = jwt.setSubject(sub);
  return { value: await jwt.sign(key()), maxAge };
}

export const cookieOptions = (maxAge: number) => ({ httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge });

/** Reads and checks a cookie value. Null if it isn't ours, has expired, or lacks a backend token. */
export async function readSessionValue(kind: Kind, raw: string | undefined): Promise<SessionClaims | null> {
  if (!raw || !process.env.AUTH_SECRET) return null;
  try {
    const { payload } = await jwtVerify(raw, key(), { audience: AUD[kind] });
    if (typeof payload.bt !== "string") return null;
    if (kind === "user" && typeof payload.sub !== "string") return null;
    return payload as unknown as SessionClaims;
  } catch {
    return null;
  }
}

/**
 * Renews the backend tokens when the access token is close to expiring.
 * - "fresh": nothing to do.
 * - { value, maxAge }: a new cookie value to set.
 * - "dead": the access token has expired and can't be renewed — sign in again.
 * A refresh that fails while the access token still works keeps the session as it is.
 */
export async function refreshIfDue(kind: Kind, s: SessionClaims): Promise<"fresh" | "dead" | { value: string; maxAge: number }> {
  const left = (s.be ?? Infinity) - now();
  if (left > REFRESH_AHEAD) return "fresh";
  if (!s.rt) return left > 0 ? "fresh" : "dead";
  try {
    const res = await fetch(`${API_BASE}${REFRESH_PATH[kind]}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ refresh_token: s.rt }),
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    const d = res.ok ? ((await res.json().catch(() => null)) as { access_token?: string; refresh_token?: string; expires_in?: number } | null) : null;
    if (!d?.access_token) return left > 0 ? "fresh" : "dead";
    return signSession(kind, { ...s, bt: d.access_token, rt: d.refresh_token ?? s.rt }, Number(d.expires_in) || 3600);
  } catch {
    return left > 0 ? "fresh" : "dead";
  }
}
