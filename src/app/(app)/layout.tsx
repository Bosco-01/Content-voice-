import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { currentUser } from "@/lib/session";
import { usageFrom } from "@/lib/usage";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  // The backend refused the session (expired or revoked): clear the cookie, then log in again.
  if (!user) redirect("/api/auth/logout?next=/studio");
  return (
    <AppShell usage={usageFrom(user.quota)} planName={user.planName} who={user.name || user.email || "Signed in"}>
      {children}
    </AppShell>
  );
}
