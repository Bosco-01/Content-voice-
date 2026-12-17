import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { shopVoices } from "@/lib/catalog";
import { currentUser } from "@/lib/session";
import { listVoices } from "@/lib/voices";
import { VoiceShop } from "./VoiceShop";
import { VoicesClient } from "./VoicesClient";

export const metadata: Metadata = { title: "Library" };

export default async function VoicesPage() {
  const user = await currentUser();
  if (!user) redirect("/login?next=/voices");
  const [voices, shop] = await Promise.all([listVoices(user.id, user.token), shopVoices(user.token)]);
  return <VoicesClient voices={voices} shop={shop.length ? <VoiceShop voices={shop} /> : null} />;
}
