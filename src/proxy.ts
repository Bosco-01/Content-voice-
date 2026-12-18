import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_COOKIE, cookieOptions, readSessionValue, refreshIfDue, USER_COOKIE, type Kind } from "@/lib/session-cookie";

// Optimistic redirects based on the session cookies, plus the quiet backend-token refresh.
// Pages and APIs still check the session with the backend.
const APP = ["/studio", "/voices", "/history", "/plans", "/account"];
const AUTH = ["/login", "/signup"];

type Outcome = { signedIn: boolean; set?: { name: string; value: string; maxAge: number }; clear?: string };

/**
 * A cookie only counts if it is ours, unexpired and carries a backend token. Cookies from before
 * the backend switch (no token inside) or signed with another secret would otherwise bounce people
 * between /signup, /studio and /login. A token close to expiry is renewed here, and the new cookie
 * is put on this request too so the page renders with the fresh token.
 */
async function check(request: NextRequest, kind: Kind, name: string): Promise<Outcome> {
  const raw = request.cookies.get(name)?.value;
  if (!raw) return { signedIn: false };
  const s = await readSessionValue(kind, raw);
  if (!s) return { signedIn: false, clear: name };
  const r = await refreshIfDue(kind, s);
  if (r === "dead") return { signedIn: false, clear: name };
  if (r === "fresh") return { signedIn: true };
  request.cookies.set(name, r.value);
  return { signedIn: true, set: { name, ...r } };
}

function finish(res: NextResponse, o: Outcome) {
  if (o.set) res.cookies.set(o.set.name, o.set.value, cookieOptions(o.set.maxAge));
  if (o.clear) res.cookies.delete(o.clear);
  return res;
}

const next = (request: NextRequest) => NextResponse.next({ request: { headers: request.headers } });

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // Admin panel and its API: their own sign-in (admins are separate accounts on the backend).
  if (pathname.startsWith("/admin") || pathname.startsWith("/api/admin-api")) {
    const o = await check(request, "admin", ADMIN_COOKIE);
    if (pathname.startsWith("/api/")) return finish(next(request), o);
    if (!o.signedIn && pathname !== "/admin/login" && pathname !== "/admin/setup") {
      const url = new URL("/admin/login", request.url);
      url.searchParams.set("next", pathname + search);
      return finish(NextResponse.redirect(url), o);
    }
    if (o.signedIn && (pathname === "/admin/login" || pathname === "/admin/setup")) return finish(NextResponse.redirect(new URL("/admin", request.url)), o);
    return finish(next(request), o);
  }

  const o = await check(request, "user", USER_COOKIE);
  if (pathname.startsWith("/api/")) return finish(next(request), o);
  if (!o.signedIn && APP.some((p) => pathname.startsWith(p))) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", pathname + search);
    return finish(NextResponse.redirect(url), o);
  }
  if (o.signedIn && AUTH.includes(pathname) && !request.nextUrl.searchParams.has("next")) {
    return finish(NextResponse.redirect(new URL("/studio", request.url)), o);
  }
  return finish(next(request), o);
}

export const config = {
  matcher: ["/admin", "/admin/:path*", "/studio/:path*", "/voices/:path*", "/history/:path*", "/plans/:path*", "/account/:path*", "/login", "/signup", "/api/((?!cron/|auth/).*)"],
};
