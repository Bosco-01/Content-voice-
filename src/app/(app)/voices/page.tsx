import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PLANS } from "@/lib/plans";
import { currentUser } from "@/lib/session";
import { listVoices } from "@/lib/voices";
import { VoicesClient } from "./VoicesClient";

export const metadata: Metadata = { title: "Voice library" };

export default async function VoicesPage() {
  const user = await currentUser();
  if (!user) redirect("/login?next=/voices");
  return <VoicesClient voices={await listVoices(user.id)} premiumOk={PLANS[user.plan].premiumVoices} />;
}
