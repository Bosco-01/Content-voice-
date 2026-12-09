import { z } from "zod";
import { fail, ok, readJson, requireUser } from "@/lib/api";
import { api } from "@/lib/cvapi";

const Body = z.object({ planId: z.number().int().positive() });

type Checkout = { reference?: string; payment?: { reference?: string; provider_reference?: string }; checkout_url?: string; authorization_url?: string; url?: string };

/**
 * Starts a plan purchase on the backend. The backend only offers its demo payment flow today:
 * we open the checkout and complete it straight away. When a real provider arrives, a returned
 * checkout URL is passed back so the browser goes there instead.
 */
export async function POST(req: Request) {
  const a = await requireUser();
  if ("error" in a) return a.error;
  const r = await readJson(req, Body);
  if ("error" in r) return r.error;

  const co = await api<Checkout>("/api/v1/payments/demo/checkout", { token: a.user.token, json: { plan_id: r.data.planId }, idempotent: true });
  if (!co.ok || !co.data) return fail(co.ok ? 502 : co.status, co.ok ? "Checkout didn't start. Please try again." : co.error);
  const url = co.data.checkout_url ?? co.data.authorization_url ?? co.data.url;
  if (url) return ok({ url });

  const ref = co.data.reference ?? co.data.payment?.reference ?? co.data.payment?.provider_reference;
  if (!ref) {
    console.error("[checkout] no reference", JSON.stringify(co.data).slice(0, 400));
    return fail(502, "Checkout didn't return a reference. Please try again.");
  }
  const done = await api(`/api/v1/payments/demo/${encodeURIComponent(ref)}/complete`, { method: "POST", token: a.user.token, idempotent: true });
  if (!done.ok) return fail(done.status, done.error);
  return ok({ done: true, reference: ref });
}
