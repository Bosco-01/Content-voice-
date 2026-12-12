import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { api, type BackendUser, type Quota } from "./cvapi";
import { prisma } from "./db";
import type { PlanId } from "./plans";
import { cookieOptions, readSessionValue, signSession, USER_COOKIE } from "./session-cookie";

/**
 * The session cookie carries our local user id plus the backend tokens (signed, httpOnly).
 * The proxy renews the backend access token with the refresh token before it runs out
 * (see session-cookie.ts), so a session lasts up to 30 days from the last visit.
 */
export const SESSION_COOKIE = USER_COOKIE;

export async function createSession(userId: string, backendToken: string, expiresInSec: number, refreshToken?: string) {
  const { value, maxAge } = await signSession("user", { sub: userId, bt: backendToken, rt: refreshToken }, expiresInSec);
  (await cookies()).set(SESSION_COOKIE, value, cookieOptions(maxAge));
}

export async function destroySession() {
  (await cookies()).delete(SESSION_COOKIE);
}

const readSession = cache(async (): Promise<{ userId: string; token: string } | null> => {
  const s = await readSessionValue("user", (await cookies()).get(SESSION_COOKIE)?.value);
  return s?.sub ? { userId: s.sub, token: s.bt } : null;
});

/** Links a backend account to a local row (for clip history and favourites). */
export async function upsertLocalUser(b: { id: number; email: string; full_name?: string }) {
  const email = b.email.toLowerCase();
  const byId = await prisma.user.findUnique({ where: { backendId: b.id } });
  if (byId) return prisma.user.update({ where: { id: byId.id }, data: { email, name: b.full_name ?? byId.name, lastSeenAt: new Date() } });
  // An account created before the backend switch keeps its history when the email matches.
  const byEmail = await prisma.user.findUnique({ where: { email } });
  if (byEmail) return prisma.user.update({ where: { id: byEmail.id }, data: { backendId: b.id, name: b.full_name ?? byEmail.name, lastSeenAt: new Date() } });
  return prisma.user.create({ data: { backendId: b.id, email, name: b.full_name ?? null } });
}

export const planIdFor = (q: Quota): PlanId => ((q.is_free_plan ?? /^free$/i.test(q.plan)) ? "FREE" : "CREATOR");

/** The signed-in user with their live backend account (plan + token balance), or null. One backend call per request. */
export const currentUser = cache(async () => {
  const s = await readSession();
  if (!s) return null;
  const [local, me] = await Promise.all([prisma.user.findUnique({ where: { id: s.userId } }), api<BackendUser>("/api/v1/auth/me", { token: s.token })]);
  if (!local || !me.ok || !me.data) return null;
  const quota = me.data.quota;
  return {
    id: local.id,
    backendId: me.data.id,
    email: me.data.email,
    name: me.data.full_name,
    phone: null as string | null,
    plan: planIdFor(quota),
    planName: quota.plan,
    /** Set once the backend exposes an admin flag on /auth/me (is_admin / is_superadmin / role). */
    isAdmin: isAdminProfile(me.data),
    quota,
    token: s.token,
  };
});

function isAdminProfile(d: unknown) {
  const o = (d ?? {}) as Record<string, unknown>;
  return o.is_admin === true || o.is_superadmin === true || o.role === "admin" || o.role === "superadmin";
}

export type SessionUser = NonNullable<Awaited<ReturnType<typeof currentUser>>>;
