import { randomBytes } from "node:crypto";
import { z } from "zod";
import { fail, ok, readJson, requireUser } from "@/lib/api";
import { prisma } from "@/lib/db";
import { createCheckout, nombaConfigured } from "@/lib/nomba";
import { activatePayment, paymentsMock } from "@/lib/payments";
import { PLANS } from "@/lib/plans";
import { siteUrl } from "@/lib/site";

const Body = z.object({
  plan: z.enum(["CREATOR"]),
  period: z.enum(["MONTHLY", "ANNUAL"]),
});

export async function POST(req: Request) {
  const a = await requireUser();
  if ("error" in a) return a.error;
  const r = await readJson(req, Body);
  if ("error" in r) return r.error;
  const plan = PLANS[r.data.plan];
  const amountKobo = plan.priceKobo![r.data.period];
  const orderReference = `cv_${Date.now().toString(36)}_${randomBytes(4).toString("hex")}`;
  const site = process.env.SITE_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL ? siteUrl() : new URL(req.url).origin;

  await prisma.payment.create({
    data: { userId: a.user.id, plan: plan.id, period: r.data.period, amountKobo, orderReference },
  });

  if (paymentsMock()) {
    await activatePayment(orderReference, { mock: true });
    return ok({ url: `/billing/return?orderReference=${orderReference}` });
  }
  if (!nombaConfigured()) return fail(503, "Payments aren't switched on yet. Please try again later.");
  const email = a.user.email ?? `${a.user.phone?.replace(/\D/g, "")}@phone.contentvoice.local`;
  try {
    const url = await createCheckout({
      orderReference,
      amountKobo,
      email,
      customerId: a.user.id,
      callbackUrl: `${site}/billing/return?orderReference=${orderReference}`,
    });
    return ok({ url });
  } catch (e) {
    console.error("[checkout]", e);
    await prisma.payment.update({ where: { orderReference }, data: { status: "FAILED" } });
    return fail(502, "We couldn't open the payment page. You haven't been charged — please try again.");
  }
}
