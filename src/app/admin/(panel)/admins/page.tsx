import type { Metadata } from "next";
import { readAdmin } from "@/lib/admin";
import { PageHead, Section } from "../../ui";
import { CreateAdmin } from "./CreateAdmin";

export const metadata: Metadata = { title: "Admins" };

export default async function AdminAdmins() {
  const admin = await readAdmin();
  return (
    <>
      <PageHead eyebrow="Admin" title="Admins" sub="Admin accounts are separate from app accounts and sign in at /admin." />
      <Section title="Your account">
        <p style={{ fontSize: 14 }}>
          {admin?.name ? `${admin.name} · ` : ""}
          {admin?.email}
          {admin?.superadmin ? " · Super admin" : ""}
        </p>
      </Section>
      <Section title="Add an admin">
        <CreateAdmin superadmin={!!admin?.superadmin} />
      </Section>
    </>
  );
}
