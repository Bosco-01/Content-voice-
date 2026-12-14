"use client";

import { useState } from "react";
import { DataTable, Field, grid, type Row } from "../../ui";
import { useAdminCall } from "../../call";

export function PaymentsAdmin({ rows }: { rows: Row[] }) {
  const { call, busy } = useAdminCall();
  return (
    <DataTable
      rows={rows}
      empty="No payments yet."
      rowHref={(p) => (p.user_id ? `/admin/users/${p.user_id}` : "#")}
      actions={(p) =>
        String(p.status) === "pending" ? (
          <button
            className="btn btn-quiet btn-sm"
            disabled={busy}
            onClick={() => {
              const reason = prompt("Why did this payment fail? (saved in the audit log)");
              if (reason && reason.trim().length >= 3) call("PATCH", `/payments/${p.id}/status`, { status: "failed", reason: reason.trim() }, "Payment marked as failed.");
            }}
          >
            Mark failed
          </button>
        ) : null
      }
    />
  );
}

export function RecordPayment({ plans }: { plans: Row[] }) {
  const { call, busy } = useAdminCall();
  const empty = { user_id: "", plan_id: "", provider: "bank_transfer", provider_reference: "", amount_minor: "", currency: "NGN", status: "pending", reason: "" };
  const [f, setF] = useState(empty);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const ok = await call(
          "POST",
          "/payments",
          { ...f, user_id: Number(f.user_id), plan_id: f.plan_id ? Number(f.plan_id) : null, amount_minor: Number(f.amount_minor), currency: f.currency.toUpperCase() },
          "Payment recorded.",
        );
        if (ok) setF(empty);
      }}
      style={{ display: "flex", flexDirection: "column", gap: 12 }}
    >
      <div style={grid}>
        <Field label="User ID">
          <input className="input" inputMode="numeric" required value={f.user_id} onChange={set("user_id")} />
        </Field>
        <Field label="Plan">
          <select className="input" value={f.plan_id} onChange={set("plan_id")}>
            <option value="">No plan</option>
            {plans.map((p) => (
              <option key={String(p.id)} value={String(p.id)}>
                {String(p.name)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Provider" hint="e.g. bank_transfer, paystack">
          <input className="input" required value={f.provider} onChange={set("provider")} />
        </Field>
        <Field label="Provider reference">
          <input className="input" required value={f.provider_reference} onChange={set("provider_reference")} />
        </Field>
        <Field label="Amount (minor units)" hint="450000 = 4,500.00">
          <input className="input" inputMode="numeric" required value={f.amount_minor} onChange={(e) => setF({ ...f, amount_minor: e.target.value.replace(/\D/g, "") })} />
        </Field>
        <Field label="Currency">
          <input className="input" required minLength={3} maxLength={3} value={f.currency} onChange={set("currency")} />
        </Field>
        <Field label="Status">
          <select className="input" value={f.status} onChange={set("status")}>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
          </select>
        </Field>
        <Field label="Reason" hint="Saved in the audit log.">
          <input className="input" required minLength={3} value={f.reason} onChange={set("reason")} />
        </Field>
      </div>
      <button className="btn btn-primary" style={{ alignSelf: "flex-start" }} disabled={busy}>
        {busy ? "Saving…" : "Record payment"}
      </button>
    </form>
  );
}
