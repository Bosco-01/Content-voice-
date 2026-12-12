import type { Metadata } from "next";
import { adminApi, rowsOf, totalOf } from "@/lib/admin";
import { LoadError, PageHead, Pager, Section } from "../../ui";
import { PaymentsAdmin, RecordPayment } from "./PaymentsAdmin";

export const metadata: Metadata = { title: "Payments" };

const LIMIT = 50;

export default async function AdminPayments({ searchParams }: { searchParams: Promise<{ offset?: string }> }) {
  const offset = Math.max(0, Number((await searchParams).offset) || 0);
  const [r, plans] = await Promise.all([adminApi(`/payments?limit=${LIMIT}&offset=${offset}`), adminApi("/plans")]);
  const rows = r.ok ? rowsOf(r.data) : [];
  return (
    <>
      <PageHead eyebrow="Admin" title="Payments" sub="Every payment on the backend. Record an offline payment, or mark one as failed." />
      {!r.ok && <LoadError error={r.error} />}
      <Section title="Payments">
        <PaymentsAdmin rows={rows} />
        <Pager base="/admin/payments" offset={offset} limit={LIMIT} total={r.ok ? totalOf(r.data) : null} count={rows.length} />
      </Section>
      <Section title="Record a payment">
        <RecordPayment plans={plans.ok ? rowsOf(plans.data) : []} />
      </Section>
    </>
  );
}
