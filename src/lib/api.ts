import "server-only";
import { NextResponse } from "next/server";
import type { z, ZodTypeAny } from "zod";
import { currentUser, type SessionUser } from "./session";

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json(data, init);
}

/** Errors always carry a sentence the user can act on. */
export function fail(status: number, message: string, extra?: Record<string, unknown>) {
  return NextResponse.json({ error: message, ...extra }, { status });
}

export async function readJson<S extends ZodTypeAny>(req: Request, schema: S): Promise<{ data: z.infer<S> } | { error: Response }> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return { error: fail(400, "We couldn't read that request. Please try again.") };
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return { error: fail(400, first?.message ?? "Please check the form and try again.", { field: first?.path?.[0] }) };
  }
  return { data: parsed.data };
}

export async function requireUser(): Promise<{ user: SessionUser } | { error: Response }> {
  const user = await currentUser();
  if (!user) return { error: fail(401, "Please log in to continue.") };
  return { user };
}
