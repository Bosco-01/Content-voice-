"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Field, grid, type Row } from "../../ui";
import { useAdminCall } from "../../call";

function PlanSelect({ plans, value, onChange, allowNone }: { plans: Row[]; value: string; onChange: (v: string) => void; allowNone?: boolean }) {
  return (
    <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
      {allowNone && <option value="">Default plan</option>}
      {!allowNone && <option value="">Choose a plan</option>}
      {plans.map((p) => (
        <option key={String(p.id)} value={String(p.id)}>
          {String(p.name ?? `Plan ${p.id}`)}
          {p.is_active === false ? " (inactive)" : ""}
        </option>
      ))}
    </select>
  );
}

export function CreateUser({ plans }: { plans: Row[] }) {
  const router = useRouter();
  const { call, busy } = useAdminCall();
  const [f, setF] = useState({ full_name: "", email: "", password: "", plan_id: "" });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await call("POST", "/users", { ...f, email: f.email.trim().toLowerCase(), plan_id: f.plan_id ? Number(f.plan_id) : null }, `Created ${f.email}.`);
    if (res) {
      setF({ full_name: "", email: "", password: "", plan_id: "" });
      const id = (res as { id?: unknown; user?: { id?: unknown } }).id ?? (res as { user?: { id?: unknown } }).user?.id;
      if (id) router.push(`/admin/users/${id}`);
    }
  };
  return (
    <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={grid}>
        <Field label="Full name">
          <input className="input" required value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} />
        </Field>
        <Field label="Email">
          <input className="input" type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        </Field>
        <Field label="Password" hint="8+ characters. Share it with them privately.">
          <input className="input" type="text" required minLength={8} maxLength={128} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
        </Field>
        <Field label="Plan">
          <PlanSelect plans={plans} value={f.plan_id} onChange={(v) => setF({ ...f, plan_id: v })} allowNone />
        </Field>
      </div>
      <button className="btn btn-primary" style={{ alignSelf: "flex-start" }} disabled={busy}>
        {busy ? "Creating…" : "Create user"}
      </button>
    </form>
  );
}

export function UserActions({ id, active, plans }: { id: string; active: boolean; plans: Row[] }) {
  const { call, busy } = useAdminCall();
  const [tokens, setTokens] = useState({ amount: "", token_source: "purchased", reason: "" });
  const [plan, setPlan] = useState({ plan_id: "", reason: "" });
  const uid = encodeURIComponent(id);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const n = Number(tokens.amount);
          if (!Number.isInteger(n) || n === 0) return;
          if (await call("POST", `/users/${uid}/units/adjust`, { amount: n, token_source: tokens.token_source, reason: tokens.reason }, n > 0 ? `Added ${n} tokens.` : `Removed ${-n} tokens.`))
            setTokens({ ...tokens, amount: "", reason: "" });
        }}
        style={{ display: "flex", flexDirection: "column", gap: 10 }}
      >
        <h3 style={{ fontSize: 14, fontWeight: 650 }}>Add or remove tokens</h3>
        <div style={grid}>
          <Field label="Amount" hint="Use a minus sign to remove, e.g. -20.">
            <input className="input" inputMode="numeric" required value={tokens.amount} onChange={(e) => setTokens({ ...tokens, amount: e.target.value.replace(/[^\d-]/g, "") })} />
          </Field>
          <Field label="Token type">
            <select className="input" value={tokens.token_source} onChange={(e) => setTokens({ ...tokens, token_source: e.target.value })}>
              <option value="purchased">Purchased</option>
              <option value="free">Free</option>
            </select>
          </Field>
          <Field label="Reason" hint="Saved in the ledger and audit log.">
            <input className="input" required minLength={3} value={tokens.reason} onChange={(e) => setTokens({ ...tokens, reason: e.target.value })} />
          </Field>
        </div>
        <button className="btn btn-ghost" style={{ alignSelf: "flex-start" }} disabled={busy}>
          Apply
        </button>
      </form>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!plan.plan_id) return;
          if (await call("POST", `/users/${uid}/plan`, { plan_id: Number(plan.plan_id), reason: plan.reason }, "Plan changed.")) setPlan({ plan_id: "", reason: "" });
        }}
        style={{ display: "flex", flexDirection: "column", gap: 10 }}
      >
        <h3 style={{ fontSize: 14, fontWeight: 650 }}>Change plan</h3>
        <div style={grid}>
          <Field label="New plan">
            <PlanSelect plans={plans} value={plan.plan_id} onChange={(v) => setPlan({ ...plan, plan_id: v })} />
          </Field>
          <Field label="Reason">
            <input className="input" required minLength={3} value={plan.reason} onChange={(e) => setPlan({ ...plan, reason: e.target.value })} />
          </Field>
        </div>
        <button className="btn btn-ghost" style={{ alignSelf: "flex-start" }} disabled={busy || !plan.plan_id}>
          Change plan
        </button>
      </form>

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <h3 style={{ fontSize: 14, fontWeight: 650 }}>Access</h3>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            className={`btn ${active ? "btn-ghost" : "btn-primary"}`}
            disabled={busy}
            onClick={() => {
              if (confirm(active ? "Block this user? They won't be able to sign in or generate." : "Unblock this user?"))
                call("PATCH", `/users/${uid}/status`, { is_active: !active }, active ? "User blocked." : "User unblocked.");
            }}
          >
            {active ? "Block user" : "Unblock user"}
          </button>
          <button
            className="btn btn-quiet"
            disabled={busy}
            onClick={() => {
              if (confirm("Revoke this user's developer API key? Apps using it stop working.")) call("POST", `/users/${uid}/api-key/revoke`, undefined, "API key revoked.");
            }}
          >
            Revoke API key
          </button>
        </div>
      </div>
    </div>
  );
}
