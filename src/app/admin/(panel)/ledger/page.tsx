import type { Metadata } from "next";
import { adminApi, rowsOf, totalOf } from "@/lib/admin";
import { DataTable, LoadError, PageHead, Pager, Section } from "../../ui";

export const metadata: Metadata = { title: "Ledger" };

const LIMIT = 50;

export default async function AdminLedger({ searchParams }: { searchParams: Promise<{ offset?: string; user?: string }> }) {
  const sp = await searchParams;
  const offset = Math.max(0, Number(sp.offset) || 0);
  const user = sp.user && /^\d+$/.test(sp.user) ? sp.user : "";
  const r = await adminApi(`/ledger?limit=${LIMIT}&offset=${offset}${user ? `&user_id=${user}` : ""}`);
  const rows = r.ok ? rowsOf(r.data) : [];
  return (
    <>
      <PageHead eyebrow="Admin" title="Token ledger" sub="Every token added or spent: sign-up grants, generations, top-ups and adjustments." />
      {!r.ok && <LoadError error={r.error} />}
      <Section
        title={user ? `User #${user}` : "All users"}
        aside={
          <form style={{ display: "flex", gap: 8 }}>
            <input className="input" name="user" inputMode="numeric" defaultValue={user} placeholder="Filter by user ID" aria-label="User ID" style={{ width: 170 }} />
            <button className="btn btn-ghost btn-sm">Filter</button>
          </form>
        }
      >
        <DataTable rows={rows} columns={rows.length && "units_delta" in rows[0] ? ["user_id", "created_at", "type", "token_source", "units_delta", "balance_after", "description"] : undefined} empty="No entries." rowHref={(e) => (e.user_id ? `/admin/users/${e.user_id}` : "#")} />
        <Pager base={user ? `/admin/ledger?user=${user}` : "/admin/ledger"} offset={offset} limit={LIMIT} total={r.ok ? totalOf(r.data) : null} count={rows.length} />
      </Section>
    </>
  );
}
