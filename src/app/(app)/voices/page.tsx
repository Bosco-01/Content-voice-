import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { planOf } from "@/lib/backend";
import { shopVoices, voiceProfileState } from "@/lib/catalog";
import { currentUser } from "@/lib/session";
import { listVoices } from "@/lib/voices";
import { MyVoice } from "./MyVoice";
import { VoiceShop } from "./VoiceShop";
import { VoicesClient } from "./VoicesClient";

export const metadata: Metadata = { title: "Library" };

export default async function VoicesPage() {
  const user = await currentUser();
  if (!user) redirect("/login?next=/voices");
  const [plan, profile] = await Promise.all([planOf(user), voiceProfileState(user.token)]);
  const [voices, shop] = await Promise.all([listVoices(user.id, user.token, profile.profiles), shopVoices(user.token)]);
  const canUpload = !plan || (!plan.is_free && plan.clone_enabled !== false);
  return (
    <VoicesClient
      voices={voices}
      myVoice={<MyVoice state={profile} enabled={canUpload} />}
      shop={shop.length ? <VoiceShop voices={shop} /> : null}
    />
  );
}
