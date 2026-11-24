import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { PLANS } from "@/lib/plans";
import { currentUser } from "@/lib/session";
import { getUsage } from "@/lib/usage";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const usage = await getUsage(user.id, user.plan);
  return (
    <AppShell usage={usage} planName={PLANS[user.plan].name} who={user.email ?? user.phone ?? "Signed in"}>
      {children}
    </AppShell>
  );
}
