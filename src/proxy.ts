import { NextResponse, type NextRequest } from "next/server";

// Optimistic redirects from cookie presence only. Pages and APIs still verify the session.
const APP = ["/studio", "/voices", "/history", "/plans", "/account"];
const AUTH = ["/login", "/signup"];

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const signedIn = request.cookies.has("cv_session");
  if (!signedIn && APP.some((p) => pathname.startsWith(p))) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  if (signedIn && AUTH.includes(pathname) && !request.nextUrl.searchParams.has("next")) {
    return NextResponse.redirect(new URL("/studio", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/studio/:path*", "/voices/:path*", "/history/:path*", "/plans/:path*", "/account/:path*", "/login", "/signup"],
};
