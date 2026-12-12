import type { Metadata } from "next";
import { adminApi, rowsOf } from "@/lib/admin";
import { LoadError, PageHead, Section } from "../../ui";
import { PlansAdmin } from "./PlansAdmin";

export const metadata: Metadata = { title: "Plans" };

export default async function AdminPlans() {
  const r = await adminApi("/plans");
  return (
    <>
      <PageHead eyebrow="Admin" title="Plans" sub="What each plan costs, how many tokens it gives, and what it unlocks. Users see active plans on their Plans page." />
      {!r.ok && <LoadError error={r.error} />}
      <Section title="Plans">
        <PlansAdmin plans={r.ok ? rowsOf(r.data) : []} />
      </Section>
    </>
  );
}
