import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { currentUser } from "@/lib/session";
import { usageFrom } from "@/lib/usage";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  // "next" stops the proxy bouncing a stale cookie straight back here.
  if (!user) redirect("/login?next=/studio");
  return (
    <AppShell usage={usageFrom(user.quota)} planName={user.planName} who={user.name || user.email || "Signed in"}>
      {children}
    </AppShell>
  );
}
