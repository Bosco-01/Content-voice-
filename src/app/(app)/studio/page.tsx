import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { limitsFor, planOf, voiceProfile } from "@/lib/backend";
import { clipDTO } from "@/lib/clips";
import { prisma } from "@/lib/db";
import { currentUser } from "@/lib/session";
import { usageFrom } from "@/lib/usage";
import { listVoices } from "@/lib/voices";
import { StudioClient } from "./StudioClient";

export const metadata: Metadata = { title: "Studio" };

export default async function StudioPage({ searchParams }: { searchParams: Promise<{ voice?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/login?next=/studio");
  const [plan, profile, last, sp] = await Promise.all([
    planOf(user),
    voiceProfile(user.token),
    prisma.clip.findFirst({
      where: { userId: user.id, expiresAt: { gt: new Date() } },
      include: { voice: true },
      orderBy: { createdAt: "desc" },
    }),
    searchParams,
  ]);
  const limits = limitsFor(user, plan);
  const voices = await listVoices(user.id, { cloneReady: profile === "ready" && limits.cloneEnabled });
  return (
    <StudioClient
      voices={voices}
      initialUsage={usageFrom(user.quota)}
      initialClip={last ? clipDTO(last) : null}
      initialVoice={sp.voice ?? null}
      plan={{ ...limits, commercial: !limits.free, voiceProfile: profile }}
    />
  );
}
