import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { readAdmin } from "@/lib/admin";
import { AdminShell } from "../AdminShell";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin · ContentVoice" }, robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await readAdmin();
  if (!admin) redirect("/admin/login");
  return (
    <AdminShell who={admin.name || admin.email} superadmin={admin.superadmin}>
      {children}
    </AdminShell>
  );
}
