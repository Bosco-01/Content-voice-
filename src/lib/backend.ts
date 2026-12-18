import "server-only";
import { api, type BackendPlan } from "./cvapi";
import type { SessionUser } from "./session";

/** Limits the backend publishes on GET /api/v1/voices (usage_quota). Used when that call fails. */
export const DEFAULT_LIMITS = { gttsWords: 1000, cloneWords: 500, previewChars: 100 };

/**
 * The studio allows at least 500 words per script. The backend plan's
 * max_words_per_request can raise this further; the backend still enforces its own cap.
 */
export const MIN_WORDS_PER_SCRIPT = 500;

let plansCache: { at: number; plans: BackendPlan[] } | null = null;

/** The backend's plan list. It needs a signed-in token; cached for five minutes. */
export async function getPlans(token: string): Promise<BackendPlan[]> {
  if (plansCache && Date.now() - plansCache.at < 5 * 60_000) return plansCache.plans;
  const r = await api<BackendPlan[] | { plans: BackendPlan[] }>("/api/v1/plans", { token });
  if (!r.ok || !r.data) return plansCache?.plans ?? [];
  const plans = Array.isArray(r.data) ? r.data : (r.data.plans ?? []);
  plansCache = { at: Date.now(), plans };
  return plans;
}

export async function planOf(user: SessionUser): Promise<BackendPlan | null> {
  const plans = await getPlans(user.token);
  return plans.find((p) => p.name.toLowerCase() === user.planName.toLowerCase()) ?? (user.quota.is_free_plan ? (plans.find((p) => p.is_free) ?? null) : null);
}

/** What the studio needs to know about the user's plan to show limits and costs. */
export type PlanLimits = {
  name: string;
  free: boolean;
  maxWords: number;
  gttsWords: number;
  /** Word limit for preset voices (the backend calls this engine "clone"). */
  cloneWords: number;
  /** Characters one token buys, per engine (free tokens are priced separately on the backend). */
  gttsCharsPerToken: number;
  cloneCharsPerToken: number;
  /** Whether the plan allows the user's own recorded voice (the backend still enforces uploads). */
  cloneEnabled: boolean;
};

export function limitsFor(user: SessionUser, plan: BackendPlan | null): PlanLimits {
  const free = user.quota.is_free_plan ?? plan?.is_free ?? true;
  const cap = (n: number | undefined, fallback: number) => (n && n > 0 ? Math.min(n, fallback) : fallback);
  const floor = (n: number) => Math.max(n, MIN_WORDS_PER_SCRIPT);
  return {
    name: user.planName,
    free,
    maxWords: floor(plan?.max_words_per_request || DEFAULT_LIMITS.gttsWords),
    gttsWords: floor(cap(plan?.max_words_per_request, DEFAULT_LIMITS.gttsWords)),
    cloneWords: floor(cap(plan?.max_words_per_request, DEFAULT_LIMITS.cloneWords)),
    gttsCharsPerToken: Math.max(1, (free ? plan?.free_gtts_characters_per_unit : plan?.gtts_characters_per_unit) || 10),
    cloneCharsPerToken: Math.max(1, plan?.clone_characters_per_unit || 1),
    cloneEnabled: plan?.clone_enabled !== false,
  };
}

export const countWords = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0);
