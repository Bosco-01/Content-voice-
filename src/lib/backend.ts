import "server-only";
import { api, type BackendPlan } from "./cvapi";
import type { SessionUser } from "./session";

/** Limits the backend publishes on GET /api/v1/voices (usage_quota). Used when that call fails. */
export const DEFAULT_LIMITS = { gttsWords: 1000, cloneWords: 500, previewChars: 100 };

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

export type VoiceProfileStatus = "missing" | "processing" | "ready" | "failed" | "unknown";

/** Whether the user's own voice (for cloning) has been recorded and processed. */
export async function voiceProfile(token: string): Promise<VoiceProfileStatus> {
  const r = await api<{ voice_profile?: string; status?: string }>("/api/v1/user/voice-profile", { token, timeoutMs: 8000 });
  if (!r.ok || !r.data) return "unknown";
  const s = String(r.data.voice_profile ?? r.data.status ?? "").toLowerCase();
  if (s === "missing" || s === "none" || s === "") return "missing";
  if (/fail|error|reject/.test(s)) return "failed";
  if (/process|pending|queued/.test(s)) return "processing";
  return "ready";
}

/** What the studio needs to know about the user's plan to show limits and costs. */
export type PlanLimits = {
  name: string;
  free: boolean;
  maxWords: number;
  gttsWords: number;
  cloneWords: number;
  /** Characters one token buys, per engine (free tokens are priced separately on the backend). */
  gttsCharsPerToken: number;
  cloneCharsPerToken: number;
  cloneEnabled: boolean;
};

export function limitsFor(user: SessionUser, plan: BackendPlan | null): PlanLimits {
  const free = user.quota.is_free_plan ?? plan?.is_free ?? true;
  const cap = (n: number | undefined, fallback: number) => (n && n > 0 ? Math.min(n, fallback) : fallback);
  return {
    name: user.planName,
    free,
    maxWords: plan?.max_words_per_request || DEFAULT_LIMITS.gttsWords,
    gttsWords: cap(plan?.max_words_per_request, DEFAULT_LIMITS.gttsWords),
    cloneWords: cap(plan?.max_words_per_request, DEFAULT_LIMITS.cloneWords),
    gttsCharsPerToken: Math.max(1, (free ? plan?.free_gtts_characters_per_unit : plan?.gtts_characters_per_unit) || 10),
    cloneCharsPerToken: Math.max(1, plan?.clone_characters_per_unit || 1),
    cloneEnabled: plan?.clone_enabled ?? false,
  };
}

export const countWords = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0);
