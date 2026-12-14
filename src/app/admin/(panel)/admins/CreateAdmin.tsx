"use client";

import { useState } from "react";
import { Field, grid } from "../../ui";
import { useAdminCall } from "../../call";

export function CreateAdmin({ superadmin }: { superadmin: boolean }) {
  const { call, busy } = useAdminCall();
  const empty = { full_name: "", email: "", password: "", is_superadmin: false };
  const [f, setF] = useState(empty);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (await call("POST", "/admins", { ...f, email: f.email.trim().toLowerCase() }, `Admin ${f.email} added.`)) setF(empty);
      }}
      style={{ display: "flex", flexDirection: "column", gap: 12 }}
    >
      {!superadmin && <p className="muted" style={{ fontSize: 13 }}>Only super admins can add admins; the backend will refuse otherwise.</p>}
      <div style={grid}>
        <Field label="Full name">
          <input className="input" required value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} />
        </Field>
        <Field label="Email">
          <input className="input" type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        </Field>
        <Field label="Password" hint="12+ characters. Share it privately.">
          <input className="input" type="text" required minLength={12} maxLength={128} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
        </Field>
      </div>
      <label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 14 }}>
        <input type="checkbox" checked={f.is_superadmin} onChange={(e) => setF({ ...f, is_superadmin: e.target.checked })} />
        Super admin (can add other admins)
      </label>
      <button className="btn btn-primary" style={{ alignSelf: "flex-start" }} disabled={busy}>
        {busy ? "Adding…" : "Add admin"}
      </button>
    </form>
  );
}
