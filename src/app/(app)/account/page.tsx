import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { PLANS } from "@/lib/plans";
import { currentUser } from "@/lib/session";
import { getUsage } from "@/lib/usage";
import { AccountClient } from "./AccountClient";

export const metadata: Metadata = { title: "Settings" };

export default async function AccountPage() {
  const user = await currentUser();
  if (!user) redirect("/login?next=/account");
  const [usage, payments] = await Promise.all([
    getUsage(user.id, user.plan),
    prisma.payment.findMany({ where: { userId: user.id, status: "SUCCESSFUL" }, orderBy: { paidAt: "desc" }, take: 12 }),
  ]);
  return (
    <AccountClient
      who={{ email: user.email, phone: user.phone }}
      plan={{ id: user.plan, name: PLANS[user.plan].name, period: user.planPeriod, endsAt: user.planEndsAt?.toISOString() ?? null, cancelled: user.planCancelled }}
      usage={usage}
      payments={payments.map((p) => ({ id: p.id, plan: PLANS[p.plan].name, period: p.period, amountKobo: p.amountKobo, paidAt: (p.paidAt ?? p.createdAt).toISOString(), ref: p.orderReference }))}
    />
  );
}
