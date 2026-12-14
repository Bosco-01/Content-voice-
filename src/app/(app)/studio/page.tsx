import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { limitsFor, planOf, voiceProfile } from "@/lib/backend";
import { gttsLanguages, ownedShopVoices } from "@/lib/catalog";
import { clipDTO } from "@/lib/clips";
import { prisma } from "@/lib/db";
import { currentUser } from "@/lib/session";
import { usageFrom } from "@/lib/usage";
import { listVoices, shopVoiceDTO } from "@/lib/voices";
import { StudioClient } from "./StudioClient";

export const metadata: Metadata = { title: "Studio" };

export default async function StudioPage({ searchParams }: { searchParams: Promise<{ voice?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/login?next=/studio");
  const [plan, profile, last, sp, languages, owned] = await Promise.all([
    planOf(user),
    voiceProfile(user.token),
    prisma.clip.findFirst({
      where: { userId: user.id, expiresAt: { gt: new Date() } },
      include: { voice: true },
      orderBy: { createdAt: "desc" },
    }),
    searchParams,
    gttsLanguages(),
    ownedShopVoices(user.token),
  ]);
  const limits = limitsFor(user, plan);
  const catalogue = await listVoices(user.id, { cloneReady: profile === "ready" && limits.cloneEnabled });
  const voices = [...catalogue, ...owned.map(shopVoiceDTO)];
  return (
    <StudioClient
      voices={voices}
      initialUsage={usageFrom(user.quota)}
      initialClip={last ? clipDTO(last) : null}
      initialVoice={sp.voice ?? null}
      plan={{ ...limits, commercial: !limits.free, voiceProfile: profile, previewWords: plan?.preview_minimum_words || 30, previews: plan?.preview_enabled ?? true }}
      languages={languages}
    />
  );
}
