import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { clipDTO } from "@/lib/clips";
import { prisma } from "@/lib/db";
import { PLANS } from "@/lib/plans";
import { currentUser } from "@/lib/session";
import { getUsage } from "@/lib/usage";
import { listVoices } from "@/lib/voices";
import { StudioClient } from "./StudioClient";

export const metadata: Metadata = { title: "Studio" };

export default async function StudioPage({ searchParams }: { searchParams: Promise<{ voice?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/login?next=/studio");
  const [voices, usage, last, sp] = await Promise.all([
    listVoices(user.id),
    getUsage(user.id, user.plan),
    prisma.clip.findFirst({
      where: { userId: user.id, expiresAt: { gt: new Date() } },
      include: { voice: true },
      orderBy: { createdAt: "desc" },
    }),
    searchParams,
  ]);
  const plan = PLANS[user.plan];
  return (
    <StudioClient
      voices={voices}
      initialUsage={usage}
      initialClip={last ? clipDTO(last) : null}
      initialVoice={sp.voice ?? null}
      plan={{
        id: plan.id,
        name: plan.name,
        premiumVoices: plan.premiumVoices,
        styles: plan.styles,
        pauses: plan.pauses,
        wav: plan.wav,
        commercial: plan.commercial,
      }}
    />
  );
}
