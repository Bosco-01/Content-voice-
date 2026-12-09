import "server-only";
import type { Quota } from "./cvapi";

/** The token balance, as the backend reports it. `unit` is the backend's word for it ("tokens"). */
export type Usage = { used: number; allowance: number; left: number; resetsAt: string; unit: string };

export function usageFrom(q: Quota): Usage {
  const left = Math.max(0, (q.tokens_remaining ?? 0) + (q.free_tokens_remaining ?? 0));
  const allowance = Math.max(left, (q.monthly_allowance ?? 0) + (q.free_token_allowance ?? 0) + (q.purchased_tokens_remaining ?? 0));
  const resetsAt = (q.is_free_plan ? q.free_tokens_reset_at : q.tokens_reset_at) ?? q.free_tokens_reset_at ?? q.tokens_reset_at ?? new Date().toISOString();
  return { used: Math.max(0, allowance - left), allowance, left, resetsAt, unit: q.unit || "tokens" };
}
