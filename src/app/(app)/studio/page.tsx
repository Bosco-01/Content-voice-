import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { limitsFor, planOf } from "@/lib/backend";
import { gttsOptions } from "@/lib/catalog";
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
  const [plan, last, sp, options, voices] = await Promise.all([
    planOf(user),
    prisma.clip.findFirst({
      where: { userId: user.id, expiresAt: { gt: new Date() } },
      include: { voice: true },
      orderBy: { createdAt: "desc" },
    }),
    searchParams,
    gttsOptions(),
    listVoices(user.id, user.token),
  ]);
  const limits = limitsFor(user, plan);
  return (
    <StudioClient
      voices={voices}
      initialUsage={usageFrom(user.quota)}
      initialClip={last ? clipDTO(last) : null}
      initialVoice={sp.voice ?? null}
      plan={{ ...limits, commercial: !limits.free, previewWords: plan?.preview_minimum_words || 30, previews: plan?.preview_enabled ?? true }}
      languages={options.languages}
      defaultLanguage={options.defaultLanguage}
      defaultTld={options.defaultTld}
    />
  );
}
