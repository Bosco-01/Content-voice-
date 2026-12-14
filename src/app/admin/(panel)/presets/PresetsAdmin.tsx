"use client";

import { useRef, useState } from "react";
import { DataTable, Field, grid, type Row } from "../../ui";
import { useAdminCall } from "../../call";

export function PresetsAdmin({ presets }: { presets: Row[] }) {
  const { call, busy } = useAdminCall();
  const [f, setF] = useState({ name: "", gender: "female", style: "natural", consent: false, price: "0", currency: "NGN" });
  const setPrice = (p: Row) => {
    const current = Number(p.price_minor ?? 0);
    const answer = prompt(`New price for ${String(p.name ?? "this preset")} in minor units (e.g. 150000 = ₦1,500.00). 0 makes it free.`, String(current));
    if (answer === null) return;
    const price = Number(answer.trim());
    if (!Number.isInteger(price) || price < 0) return alert("Enter a whole number, 0 or more.");
    const currency = String(p.currency ?? "NGN");
    call("PATCH", `/voice-presets/${p.id}/price?${new URLSearchParams({ price_minor: String(price), currency })}`, undefined, "Price updated.");
  };
  const file = useRef<HTMLInputElement>(null);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <DataTable
        rows={presets}
        empty="No presets yet."
        actions={(p) => (
          <>
            <button className="btn btn-quiet btn-sm" disabled={busy} onClick={() => setPrice(p)}>
              Price
            </button>
            <button
              className="btn btn-quiet btn-sm"
              disabled={busy}
              onClick={() => {
                if (confirm(`Turn off the ${String(p.name ?? "selected")} preset?`)) call("DELETE", `/voice-presets/${p.id}`, undefined, "Preset turned off.");
              }}
            >
              Turn off
            </button>
          </>
        )}
      />
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const sample = file.current?.files?.[0];
          if (!sample) return;
          const form = new FormData();
          form.append("voice_sample", sample, sample.name);
          const q = new URLSearchParams({ name: f.name.trim(), gender: f.gender, style: f.style, consent_confirmed: String(f.consent), price_minor: String(Math.max(0, Math.round(Number(f.price) || 0))), currency: f.currency.trim().toUpperCase() || "NGN" });
          if (await call("POST", `/voice-presets?${q}`, form, "Preset added.")) {
            setF({ name: "", gender: "female", style: "natural", consent: false, price: "0", currency: "NGN" });
            if (file.current) file.current.value = "";
          }
        }}
        style={{ display: "flex", flexDirection: "column", gap: 12 }}
      >
        <h3 style={{ fontSize: 15, fontWeight: 650 }}>Add a preset</h3>
        <div style={grid}>
          <Field label="Name">
            <input className="input" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          </Field>
          <Field label="Gender">
            <select className="input" value={f.gender} onChange={(e) => setF({ ...f, gender: e.target.value })}>
              <option value="female">Female</option>
              <option value="male">Male</option>
            </select>
          </Field>
          <Field label="Style">
            <select className="input" value={f.style} onChange={(e) => setF({ ...f, style: e.target.value })}>
              <option value="natural">Natural</option>
              <option value="calm">Calm</option>
              <option value="energetic">Energetic</option>
            </select>
          </Field>
          <Field label="Price (minor units)" hint="e.g. 150000 = ₦1,500.00. 0 = free.">
            <input className="input" type="number" min={0} step={1} value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} />
          </Field>
          <Field label="Currency">
            <input className="input" maxLength={3} value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value })} />
          </Field>
          <Field label="Recording" hint="Clear speech, about 20–30 seconds.">
            <input ref={file} className="input" type="file" accept="audio/*" required />
          </Field>
        </div>
        <label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 14 }}>
          <input type="checkbox" checked={f.consent} onChange={(e) => setF({ ...f, consent: e.target.checked })} required />
          The speaker has given written consent for their voice to be used.
        </label>
        <button className="btn btn-primary" style={{ alignSelf: "flex-start" }} disabled={busy || !f.consent}>
          {busy ? "Uploading…" : "Add preset"}
        </button>
      </form>
    </div>
  );
}
