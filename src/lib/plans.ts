/**
 * Plan copy for the marketing pages, plus small shared helpers.
 *
 * The real plans, prices and token balances live on the ContentVoice backend (GET /api/v1/plans);
 * the signed-in app reads them from there. FREE vs paid here only controls how long audio is kept.
 */
export type PlanId = "FREE" | "CREATOR" | "BUSINESS";
export type Period = "MONTHLY" | "ANNUAL";

export type PlanInfo = {
  id: PlanId;
  name: string;
  blurb: string;
  /** Characters per calendar month. */
  allowance: number;
  /** Kobo. null = not sold online (contact sales). */
  priceKobo: { MONTHLY: number; ANNUAL: number } | null;
  premiumVoices: boolean;
  styles: boolean;
  commercial: boolean;
  priority: boolean;
  /** How long generated audio is kept. */
  keepDays: number;
};

export const PLANS: Record<PlanId, PlanInfo> = {
  FREE: {
    id: "FREE",
    name: "Free",
    blurb: "Try every standard voice",
    allowance: 10_000,
    priceKobo: { MONTHLY: 0, ANNUAL: 0 },
    premiumVoices: false,
    styles: false,
    commercial: false,
    priority: false,
    keepDays: 1,
  },
  CREATOR: {
    id: "CREATOR",
    name: "Creator",
    blurb: "For creators, churches and small businesses",
    allowance: 150_000,
    priceKobo: { MONTHLY: 4_500_00, ANNUAL: 45_000_00 },
    premiumVoices: true,
    styles: true,
    commercial: true,
    priority: true,
    keepDays: 90,
  },
  BUSINESS: {
    id: "BUSINESS",
    name: "Business",
    blurb: "For teams, radio stations and schools",
    allowance: 1_000_000,
    priceKobo: null,
    premiumVoices: true,
    styles: true,
    commercial: true,
    priority: true,
    keepDays: 365,
  },
};

export const SALES_EMAIL = "hello@maekandex.com";

/** Delivery styles for preset voices (the backend's "expression"). Standard voices read naturally. */
export const STYLES = [
  { id: "natural", label: "Natural" },
  { id: "calm", label: "Calm" },
  { id: "energetic", label: "Energetic" },
] as const;
export type StyleId = (typeof STYLES)[number]["id"];

export function naira(kobo: number) {
  return "₦" + (kobo / 100).toLocaleString("en-NG", { maximumFractionDigits: 0 });
}

/** Rough speaking time for a script, at ~15 characters per second. */
export function estimateSeconds(chars: number, speed = 1) {
  return Math.max(1, Math.round(chars / 15 / speed));
}

export type CheckoutPlan = { id: number; name: string };

/** Starts a backend checkout for a plan. Returns the payment URL when one is needed. */
export async function startCheckout(plan: CheckoutPlan): Promise<{ ok: true; url?: string } | { ok: false; error: string }> {
  try {
    const res = await fetch("/api/plans/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ planId: plan.id }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: data.error ?? "Couldn't start checkout. Try again." };
    return { ok: true, url: typeof data.url === "string" ? data.url : undefined };
  } catch {
    return { ok: false, error: "You seem to be offline. Check your connection and try again." };
  }
}
