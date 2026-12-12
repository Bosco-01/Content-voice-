import type { Metadata } from "next";
import { adminApi, rowsOf, totalOf } from "@/lib/admin";
import { DataTable, LoadError, PageHead, Pager, Section } from "../../ui";
import { CreateUser } from "./UserForms";

export const metadata: Metadata = { title: "Users" };

const LIMIT = 50;

export default async function AdminUsers({ searchParams }: { searchParams: Promise<{ offset?: string; q?: string }> }) {
  const sp = await searchParams;
  const offset = Math.max(0, Number(sp.offset) || 0);
  const [r, plans] = await Promise.all([adminApi(`/users?limit=${LIMIT}&offset=${offset}`), adminApi("/plans")]);
  let rows = r.ok ? rowsOf(r.data) : [];
  const q = sp.q?.trim().toLowerCase();
  if (q) rows = rows.filter((u) => [u.email, u.full_name, u.id].join(" ").toLowerCase().includes(q));
  return (
    <>
      <PageHead eyebrow="Admin" title="Users" sub="Everyone with a ContentVoice account. Open a user to change their plan, tokens or access." />
      {!r.ok && <LoadError error={r.error} />}
      <Section
        title="All users"
        aside={
          <form style={{ display: "flex", gap: 8 }}>
            <input className="input" name="q" defaultValue={sp.q ?? ""} placeholder="Search this page by name or email" aria-label="Search users" style={{ minWidth: 260 }} />
            <button className="btn btn-ghost btn-sm">Search</button>
          </form>
        }
      >
        <DataTable rows={rows} columns={pickColumns(rows)} rowHref={(u) => `/admin/users/${u.id}`} empty={q ? "No users on this page match." : "No users yet."} />
        <Pager base={q ? `/admin/users?q=${encodeURIComponent(q)}` : "/admin/users"} offset={offset} limit={LIMIT} total={r.ok ? totalOf(r.data) : null} count={r.ok ? rowsOf(r.data).length : 0} />
      </Section>
      <Section title="Add a user">
        <CreateUser plans={plans.ok ? rowsOf(plans.data) : []} />
      </Section>
    </>
  );
}

/** Prefer the useful columns when they exist; otherwise let the table choose. */
function pickColumns(rows: Record<string, unknown>[]) {
  const want = ["email", "full_name", "plan", "plan_name", "is_active", "free_tokens_available", "tokens_available", "has_developer_api_key", "created_at", "id"];
  const have = new Set(rows.flatMap((r) => Object.keys(r)));
  const cols = want.filter((k) => have.has(k));
  return cols.length >= 2 ? cols : undefined;
}
