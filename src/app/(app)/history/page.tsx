import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { clipDTO } from "@/lib/clips";
import { prisma } from "@/lib/db";
import { PLANS } from "@/lib/plans";
import { currentUser } from "@/lib/session";
import { HistoryClient } from "./HistoryClient";

export const metadata: Metadata = { title: "History" };

export default async function HistoryPage() {
  const user = await currentUser();
  if (!user) redirect("/login?next=/history");
  const plan = PLANS[user.plan];
  const clips = await prisma.clip.findMany({
    where: { userId: user.id, expiresAt: { gt: new Date() } },
    include: { voice: true },
    orderBy: { createdAt: "desc" },
    take: plan.history ? 100 : 1,
  });
  return <HistoryClient clips={clips.map(clipDTO)} locked={!plan.history} wav={plan.wav} keepDays={plan.keepDays} />;
}
