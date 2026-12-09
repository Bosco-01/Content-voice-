import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { limitsFor, planOf, voiceProfile } from "@/lib/backend";
import { currentUser } from "@/lib/session";
import { listVoices } from "@/lib/voices";
import { MyVoice } from "./MyVoice";
import { VoicesClient } from "./VoicesClient";

export const metadata: Metadata = { title: "Library" };

export default async function VoicesPage() {
  const user = await currentUser();
  if (!user) redirect("/login?next=/voices");
  const [plan, profile] = await Promise.all([planOf(user), voiceProfile(user.token)]);
  const { cloneEnabled } = limitsFor(user, plan);
  const voices = await listVoices(user.id, { cloneReady: profile === "ready" && cloneEnabled });
  return <VoicesClient voices={voices} cloneEnabled={cloneEnabled} myVoice={<MyVoice status={profile} enabled={cloneEnabled} />} />;
}
