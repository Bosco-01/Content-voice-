import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { api, type BackendPayment, type LedgerEntry } from "@/lib/cvapi";
import { currentUser } from "@/lib/session";
import { usageFrom } from "@/lib/usage";
import { AccountClient } from "./AccountClient";

export const metadata: Metadata = { title: "Settings" };

export default async function AccountPage() {
  const user = await currentUser();
  if (!user) redirect("/login?next=/account");
  const [payments, ledger] = await Promise.all([
    api<{ payments: BackendPayment[] }>("/api/v1/payments?limit=12", { token: user.token }),
    api<{ entries: LedgerEntry[] }>("/api/v1/ledger?limit=15", { token: user.token }),
  ]);
  return (
    <AccountClient
      who={{ email: user.email, name: user.name }}
      plan={{ name: user.planName, free: user.plan === "FREE", developerApi: user.quota.developer_api_enabled }}
      usage={usageFrom(user.quota)}
      payments={(payments.ok && payments.data?.payments) || []}
      ledger={(ledger.ok && ledger.data?.entries) || []}
    />
  );
}
