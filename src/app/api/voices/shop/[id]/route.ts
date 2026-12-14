import { fail, ok, requireUser } from "@/lib/api";
import { api } from "@/lib/cvapi";

type Purchase = {
  reference?: string;
  provider_reference?: string;
  payment?: { reference?: string; provider_reference?: string };
  purchase?: { reference?: string };
  checkout_url?: string;
  authorization_url?: string;
  url?: string;
  owned?: boolean;
  status?: string;
};

/**
 * Buys a voice from the voice shop (POST). Like plans, the backend only has its demo
 * payment flow today, so we complete it straight away; a real checkout URL, when the
 * backend returns one, is passed back for the browser to open instead.
 */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await requireUser();
  if ("error" in a) return a.error;
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) return fail(404, "That voice isn't in the shop.");

  const p = await api<Purchase>(`/api/v1/user/voices/${id}/purchase`, { method: "POST", token: a.user.token, idempotent: true });
  if (!p.ok) return fail(p.status, p.status === 404 ? "That voice isn't in the shop any more." : p.error);
  const d = p.data ?? {};
  const url = d.checkout_url ?? d.authorization_url ?? d.url;
  if (url && /^https?:\/\//.test(url)) return ok({ url });
  if (d.owned || /complete|paid|success/i.test(d.status ?? "")) return ok({ done: true });

  const ref = d.reference ?? d.provider_reference ?? d.payment?.reference ?? d.payment?.provider_reference ?? d.purchase?.reference;
  if (!ref) {
    console.error("[voice-shop] no reference", JSON.stringify(d).slice(0, 400));
    return fail(502, "The purchase didn't return a reference. Please try again.");
  }
  const done = await api(`/api/v1/user/voices/purchases/demo/${encodeURIComponent(ref)}/complete`, { method: "POST", token: a.user.token, idempotent: true });
  if (!done.ok) return fail(done.status, done.error);
  return ok({ done: true });
}
