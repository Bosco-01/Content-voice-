import { NextResponse } from "next/server";
import { ok } from "@/lib/api";
import { destroySession } from "@/lib/session";

export async function POST() {
  await destroySession();
  return ok({ ok: true });
}

/** Used when the backend no longer accepts a session: clears the cookie, then goes to the login page. */
export async function GET(req: Request) {
  await destroySession();
  const next = new URL(req.url).searchParams.get("next");
  const url = new URL("/login", req.url);
  if (next && next.startsWith("/") && !next.startsWith("//")) url.searchParams.set("next", next);
  return NextResponse.redirect(url);
}
