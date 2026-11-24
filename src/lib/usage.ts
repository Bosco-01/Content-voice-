import "server-only";
import { prisma } from "./db";
import { PLANS, usageWindow, type PlanId } from "./plans";

export type Usage = { used: number; allowance: number; left: number; resetsAt: string };

export async function getUsage(userId: string, plan: PlanId): Promise<Usage> {
  const { start, resetsAt } = usageWindow();
  const agg = await prisma.clip.aggregate({
    where: { userId, createdAt: { gte: start } },
    _sum: { chars: true },
  });
  const used = agg._sum.chars ?? 0;
  const allowance = PLANS[plan].allowance;
  return { used, allowance, left: Math.max(0, allowance - used), resetsAt: resetsAt.toISOString() };
}
