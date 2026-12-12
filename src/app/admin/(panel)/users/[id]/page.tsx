import type { Metadata } from "next";
import Link from "next/link";
import { adminApi, rowsOf, totalOf } from "@/lib/admin";
import { DataTable, fmt, LoadError, PageHead, Pager, Section } from "../../../ui";
import { UserActions } from "../UserForms";

export const metadata: Metadata = { title: "User" };

const LIMIT = 25;

export default async function AdminUser({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ offset?: string }> }) {
  const { id } = await params;
  const offset = Math.max(0, Number((await searchParams).offset) || 0);
  const uid = encodeURIComponent(id);
  const [u, usage, plans] = await Promise.all([adminApi<Record<string, unknown>>(`/users/${uid}`), adminApi(`/users/${uid}/usage?limit=${LIMIT}&offset=${offset}`), adminApi("/plans")]);
  const raw = (u.ok && u.data) || {};
  const user = ((raw as { user?: unknown }).user ?? raw) as Record<string, unknown>;
  const quota = (user.quota ?? (raw as { quota?: unknown }).quota ?? null) as Record<string, unknown> | null;
  const plan = user.plan && typeof user.plan === "object" ? (user.plan as Record<string, unknown>) : null;
  const scalars: [string, unknown][] = [
    ...(plan ? [["plan", `${String(plan.name ?? "")}${plan.id !== undefined ? ` (#${plan.id})` : ""}`] as [string, unknown]] : []),
    ...Object.entries(user).filter(([k, v]) => (v === null || typeof v !== "object") && !/password|hash|secret/i.test(k)),
  ];
  const active = user.is_active !== false;
  return (
    <>
      <Link href="/admin/users" className="link" style={{ fontSize: 14 }}>
        ← All users
      </Link>
      <PageHead eyebrow={`User #${id}`} title={String(user.full_name ?? user.email ?? `User ${id}`)} sub={user.email ? String(user.email) : undefined} />
      {!u.ok && <LoadError error={u.error} />}
      {u.ok && (
        <>
          <Section title="Details" aside={<span className={`badge ${active ? "badge-accent" : ""}`}>{active ? "Active" : "Blocked"}</span>}>
            <KV items={scalars} />
          </Section>
          {quota && (
            <Section title="Tokens">
              <KV items={Object.entries(quota).filter(([, v]) => v === null || typeof v !== "object")} />
            </Section>
          )}
          <Section title="Ledger" aside={<Link className="btn btn-ghost btn-sm" href={`/admin/ledger?user=${uid}`}>Open ledger</Link>}>
            <p className="muted" style={{ fontSize: 14 }}>Every token this user has been given or spent.</p>
          </Section>
          <Section title="Actions">
            <UserActions id={id} active={active} plans={plans.ok ? rowsOf(plans.data) : []} />
          </Section>
        </>
      )}
      <Section title="Usage">
        {!usage.ok ? <LoadError error={usage.error} /> : <DataTable rows={rowsOf(usage.data)} empty="No usage yet." />}
        <Pager base={`/admin/users/${uid}`} offset={offset} limit={LIMIT} total={usage.ok ? totalOf(usage.data) : null} count={usage.ok ? rowsOf(usage.data).length : 0} />
      </Section>
    </>
  );
}

function KV({ items }: { items: [string, unknown][] }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: "6px 24px" }}>
      {items.map(([k, v]) => (
        <div key={k} className="kv" style={{ padding: "6px 0" }}>
          <span className="muted" style={{ fontSize: 13 }}>
            {k.replace(/_/g, " ")}
          </span>
          <b style={{ fontSize: 14, textAlign: "right" }}>{fmt(k, v)}</b>
        </div>
      ))}
    </div>
  );
}
