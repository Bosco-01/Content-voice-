import { jwtVerify } from "jose";
import { NextResponse, type NextRequest } from "next/server";

// Optimistic redirects based on the session cookie. Pages and APIs still verify the session with the backend.
const APP = ["/studio", "/voices", "/history", "/plans", "/account"];
const AUTH = ["/login", "/signup"];
const COOKIE = "cv_session";

/**
 * A cookie only counts if it is ours, unexpired and carries a backend token. Cookies from before
 * the backend switch (no token inside) or signed with another secret would otherwise bounce people
 * between /signup, /studio and /login.
 */
async function validSession(raw: string | undefined) {
  const secret = process.env.AUTH_SECRET;
  if (!raw || !secret) return false;
  try {
    const { payload } = await jwtVerify(raw, new TextEncoder().encode(secret), { audience: "cv" });
    return typeof payload.sub === "string" && typeof payload.bt === "string";
  } catch {
    return false;
  }
}

async function validAdmin(raw: string | undefined) {
  const secret = process.env.AUTH_SECRET;
  if (!raw || !secret) return false;
  try {
    const { payload } = await jwtVerify(raw, new TextEncoder().encode(secret), { audience: "cv-admin" });
    return typeof payload.bt === "string";
  } catch {
    return false;
  }
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // Admin panel: its own sign-in (admins are separate accounts on the backend).
  if (pathname.startsWith("/admin")) {
    const rawAdmin = request.cookies.get("cv_admin")?.value;
    const admin = await validAdmin(rawAdmin);
    let res: NextResponse;
    if (!admin && pathname !== "/admin/login") {
      const url = new URL("/admin/login", request.url);
      url.searchParams.set("next", pathname + search);
      res = NextResponse.redirect(url);
    } else if (admin && pathname === "/admin/login") {
      res = NextResponse.redirect(new URL("/admin", request.url));
    } else res = NextResponse.next();
    if (rawAdmin && !admin) res.cookies.delete("cv_admin");
    return res;
  }

  const raw = request.cookies.get(COOKIE)?.value;
  const signedIn = await validSession(raw);

  let res: NextResponse;
  if (!signedIn && APP.some((p) => pathname.startsWith(p))) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", pathname + search);
    res = NextResponse.redirect(url);
  } else if (signedIn && AUTH.includes(pathname) && !request.nextUrl.searchParams.has("next")) {
    res = NextResponse.redirect(new URL("/studio", request.url));
  } else {
    res = NextResponse.next();
  }
  if (raw && !signedIn) res.cookies.delete(COOKIE);
  return res;
}

export const config = {
  matcher: ["/admin", "/admin/:path*", "/studio/:path*", "/voices/:path*", "/history/:path*", "/plans/:path*", "/account/:path*", "/login", "/signup"],
};
