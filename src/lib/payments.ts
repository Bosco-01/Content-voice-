import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { emailButton, emailShell, sendEmail } from "./messaging";
import { lookupCheckout } from "./nomba";
import { PLANS, naira } from "./plans";
import { siteUrl } from "./site";

export type VerifyResult = "SUCCESSFUL" | "FAILED" | "PENDING" | "NOT_FOUND";

/** Marks a payment paid and extends the plan (stacking onto any time left). Idempotent. */
export async function activatePayment(orderReference: string, raw?: Prisma.InputJsonValue) {
  const done = await prisma.$transaction(async (tx) => {
    const p = await tx.payment.findUnique({ where: { orderReference }, include: { user: true } });
    if (!p || p.status !== "PENDING") return null;
    await tx.payment.update({
      where: { orderReference },
      data: { status: "SUCCESSFUL", paidAt: new Date(), raw: raw ?? undefined },
    });
    const now = Date.now();
    const samePlan = p.user.plan === p.plan && p.user.planEndsAt && p.user.planEndsAt.getTime() > now;
    const from = samePlan ? p.user.planEndsAt!.getTime() : now;
    const end = new Date(from);
    if (p.period === "ANNUAL") end.setFullYear(end.getFullYear() + 1);
    else end.setMonth(end.getMonth() + 1);
    await tx.user.update({
      where: { id: p.userId },
      data: { plan: p.plan, planPeriod: p.period, planEndsAt: end, planCancelled: false },
    });
    return { ...p, endsAt: end };
  });
  if (done?.user.email) {
    const plan = PLANS[done.plan];
    const html = emailShell(
      "Payment received — thank you",
      `<p>Your <b>${plan.name}</b> plan is active until <b>${done.endsAt.toDateString()}</b>.</p>
       <p>Amount: <b>${naira(done.amountKobo)}</b> · Reference: ${done.orderReference}</p>
       ${emailButton(`${siteUrl()}/studio`, "Open the studio")}
       <p style="color:#6B7080;font-size:13px;">Plans don't renew automatically. We'll remind you before yours ends.</p>`,
    );
    sendEmail(done.user.email, "Your ContentVoice receipt", html).catch((e) => console.error("[receipt]", e));
  }
  return done;
}

export async function failPayment(orderReference: string, raw?: Prisma.InputJsonValue) {
  await prisma.payment.updateMany({
    where: { orderReference, status: "PENDING" },
    data: { status: "FAILED", raw: raw ?? undefined },
  });
}

/** Asks Nomba for the real status. Never trusts the callback query alone; the amount must match. */
export async function verifyOrder(orderReference: string): Promise<VerifyResult> {
  const payment = await prisma.payment.findUnique({ where: { orderReference } });
  if (!payment) return "NOT_FOUND";
  if (payment.status !== "PENDING") return payment.status;
  const result = await lookupCheckout(orderReference);
  const raw = (result.raw ?? {}) as Prisma.InputJsonValue;
  if (result.paid) {
    const paidNaira = Number(result.amount);
    if (Number.isFinite(paidNaira) && Math.abs(paidNaira * 100 - payment.amountKobo) > 1) {
      console.error(`[payments] amount mismatch on ${orderReference}`);
      await failPayment(orderReference, raw);
      return "FAILED";
    }
    await activatePayment(orderReference, raw);
    return "SUCCESSFUL";
  }
  if (result.failed) {
    await failPayment(orderReference, raw);
    return "FAILED";
  }
  return "PENDING";
}

export const paymentsMock = () => process.env.PAYMENTS_MOCK === "true" && process.env.NODE_ENV !== "production";
