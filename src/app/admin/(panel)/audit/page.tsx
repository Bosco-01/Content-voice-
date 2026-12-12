import type { Metadata } from "next";
import { adminApi, rowsOf, totalOf } from "@/lib/admin";
import { DataTable, LoadError, PageHead, Pager, Section } from "../../ui";

export const metadata: Metadata = { title: "Audit log" };

const LIMIT = 50;

export default async function AdminAudit({ searchParams }: { searchParams: Promise<{ offset?: string }> }) {
  const offset = Math.max(0, Number((await searchParams).offset) || 0);
  const r = await adminApi(`/audit?limit=${LIMIT}&offset=${offset}`);
  const rows = r.ok ? rowsOf(r.data) : [];
  return (
    <>
      <PageHead eyebrow="Admin" title="Audit log" sub="Who changed what, and when." />
      {!r.ok && <LoadError error={r.error} />}
      <Section title="Recent actions">
        <DataTable rows={rows} empty="Nothing recorded yet." />
        <Pager base="/admin/audit" offset={offset} limit={LIMIT} total={r.ok ? totalOf(r.data) : null} count={rows.length} />
      </Section>
    </>
  );
}
