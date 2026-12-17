import "server-only";
import { randomUUID } from "node:crypto";

/**
 * Client for the ContentVoice backend (https://contentapi.lenhub.net).
 * The backend owns accounts, plans, the token balance, payments and speech generation;
 * this app keeps only clip history and favourites. All calls run on the server, so the
 * user's access token stays in an httpOnly cookie and never reaches browser scripts.
 */
export const API_BASE = (process.env.CONTENTVOICE_API_URL || "https://contentapi.lenhub.net").replace(/\/+$/, "");

export type Quota = {
  tokens_remaining: number;
  purchased_tokens_remaining: number;
  free_tokens_remaining: number;
  tokens_reserved?: number;
  free_tokens_reserved?: number;
  monthly_allowance: number;
  free_token_allowance: number;
  tokens_reset_at: string | null;
  free_tokens_reset_at: string | null;
  unit: string;
  developer_api_enabled: boolean;
  plan: string;
  is_free_plan?: boolean;
};
export type BackendUser = { id: number; email: string; full_name: string; quota: Quota };
export type LoginResult = { access_token: string; refresh_token?: string; token_type: string; expires_in: number; user: Omit<BackendUser, "quota">; quota: Quota };
export type RegisterResult = {
  message?: string;
  /** The backend emails a 6-digit code and blocks login until /api/v1/auth/email/verify succeeds. */
  verification_required?: boolean;
  user?: Omit<BackendUser, "quota">;
  quota?: Quota;
  api_key?: string;
};
export type BackendPlan = {
  id: number;
  name: string;
  price_minor: number;
  currency: string;
  monthly_allowance: number;
  is_free: boolean;
  free_token_allowance: number;
  max_words_per_request: number;
  clone_enabled: boolean;
  gtts_enabled: boolean;
  developer_api_enabled: boolean;
  preview_enabled: boolean;
  preview_minimum_words?: number;
  preview_duration_seconds?: number;
  clone_characters_per_unit: number;
  gtts_characters_per_unit: number;
  free_gtts_characters_per_unit: number;
};
export type LedgerEntry = { id: number; type: string; token_source: string; units_delta: number; balance_after: number; reference: string; description: string; created_at: string };
export type BackendPayment = { id: number; provider?: string; provider_reference?: string; reference?: string; amount_minor: number; currency: string; status: string; plan_id?: number | null; plan?: string | null; created_at: string };

type Opts = {
  method?: string;
  token?: string | null;
  apiKey?: string;
  json?: unknown;
  form?: FormData;
  /** Generation endpoints require an Idempotency-Key; pass true for a fresh one. */
  idempotent?: boolean | string;
  timeoutMs?: number;
};

export type ApiResult<T> =
  | { ok: true; status: number; data: T; bytes?: undefined; contentType: string }
  | { ok: true; status: number; data?: undefined; bytes: Buffer; contentType: string }
  | { ok: false; status: number; error: string };

/** Turns any backend error body into one sentence a person can act on. */
function errorText(status: number, body: unknown): string {
  const b = body as { detail?: unknown; error?: unknown; message?: unknown } | null;
  const raw = b?.detail ?? b?.error ?? b?.message;
  if (status >= 500) {
    if (typeof raw === "string" && /model or table not found/i.test(raw)) return "The voice service isn't ready yet. Please try again shortly.";
    return "The ContentVoice server is having a problem right now. Please try again shortly.";
  }
  if (typeof raw === "string" && raw.trim()) {
    if (raw === "Invalid request") return "Some details are missing or invalid. Check the form and try again.";
    if (raw === "Internal Server Error") return "The voice service had a problem. Nothing was charged — please try again shortly.";
    if (/model or table not found/i.test(raw)) return "The voice service isn't ready yet. Please try again shortly.";
    return raw;
  }
  if (Array.isArray(raw) && raw[0]?.msg) return String(raw[0].msg);
  if (status === 429) return "Too many requests. Please wait a minute and try again.";
  if (status >= 500) return "The voice service had a problem. Please try again shortly.";
  return "That didn't work. Please try again.";
}

export async function api<T = unknown>(path: string, o: Opts = {}): Promise<ApiResult<T>> {
  const headers: Record<string, string> = { Accept: "application/json, audio/*" };
  if (o.token) headers.Authorization = `Bearer ${o.token}`;
  if (o.apiKey) headers["X-API-Key"] = o.apiKey;
  if (o.idempotent) headers["Idempotency-Key"] = typeof o.idempotent === "string" ? o.idempotent : randomUUID();
  let body: BodyInit | undefined;
  if (o.form) body = o.form;
  else if (o.json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(o.json);
  }
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method: o.method ?? (body ? "POST" : "GET"),
      headers,
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(o.timeoutMs ?? 20_000),
    });
  } catch (e) {
    console.error("[cvapi]", path, (e as Error).message);
    return { ok: false, status: 503, error: "We couldn't reach the voice service. Check your connection and try again." };
  }
  const contentType = res.headers.get("content-type") ?? "";
  if (!res.ok) {
    const parsed = contentType.includes("json") ? await res.json().catch(() => null) : null;
    if (res.status >= 500) console.error("[cvapi]", path, res.status, parsed);
    return { ok: false, status: res.status, error: errorText(res.status, parsed) };
  }
  if (contentType.includes("json")) return { ok: true, status: res.status, data: (await res.json()) as T, contentType };
  return { ok: true, status: res.status, bytes: Buffer.from(await res.arrayBuffer()), contentType };
}

/** Best guess at the user's real name for the backend's required full_name. */
export function fullNameFor(name: string | undefined | null, email: string) {
  const n = name?.trim();
  if (n) return n;
  const local = email.split("@")[0].replace(/[._-]+/g, " ").trim();
  return local ? local.replace(/\b\w/g, (c) => c.toUpperCase()) : "ContentVoice user";
}
