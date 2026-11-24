/**
 * Plans, allowances and prices. Shared by server and client.
 *
 * PRICES AND ALLOWANCES ARE PLACEHOLDERS — the PRD leaves them to a separate pricing decision.
 * Change them here; every page and the checkout read from this file.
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
  pauses: boolean;
  wav: boolean;
  history: boolean;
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
    pauses: false,
    wav: false,
    history: false,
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
    pauses: true,
    wav: true,
    history: true,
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
    pauses: true,
    wav: true,
    history: true,
    commercial: true,
    priority: true,
    keepDays: 365,
  },
};

export const SALES_EMAIL = "hello@maekandex.com";
export const MAX_SCRIPT = 20_000;

export const STYLES = [
  { id: "natural", label: "Natural", paid: false },
  { id: "calm", label: "Calm", paid: true },
  { id: "energetic", label: "Energetic", paid: true },
  { id: "formal", label: "Formal", paid: true },
] as const;
export type StyleId = (typeof STYLES)[number]["id"];

export function naira(kobo: number) {
  return "₦" + (kobo / 100).toLocaleString("en-NG", { maximumFractionDigits: 0 });
}

/** A paid plan whose period has ended counts as Free. */
export function effectivePlan(u: { plan: PlanId; planEndsAt: Date | null }): PlanId {
  if (u.plan === "FREE") return "FREE";
  if (u.planEndsAt && u.planEndsAt.getTime() < Date.now()) return "FREE";
  return u.plan;
}

/** Start of the current calendar month and of the next one, in Lagos time (UTC+1, no DST). */
export function usageWindow(now = new Date()) {
  const lagos = new Date(now.getTime() + 60 * 60 * 1000);
  const y = lagos.getUTCFullYear();
  const m = lagos.getUTCMonth();
  const start = new Date(Date.UTC(y, m, 1) - 60 * 60 * 1000);
  const resetsAt = new Date(Date.UTC(y, m + 1, 1) - 60 * 60 * 1000);
  return { start, resetsAt };
}

/** Rough speaking time for a script, at ~15 characters per second. */
export function estimateSeconds(chars: number, speed = 1) {
  return Math.max(1, Math.round(chars / 15 / speed));
}
