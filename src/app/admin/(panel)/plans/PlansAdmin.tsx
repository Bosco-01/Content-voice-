"use client";

import { useState } from "react";
import { DataTable, Field, grid, type Row } from "../../ui";
import { useAdminCall } from "../../call";

/** Fields from the backend's CreatePlanInput / UpdatePlanInput, with its defaults. */
const NUMBERS: [string, string, number, string?][] = [
  ["price_minor", "Price (minor units)", 0, "e.g. 450000 = ₦4,500.00 or $4,500.00"],
  ["monthly_allowance", "Tokens a month", 1000],
  ["free_token_allowance", "Free tokens", 0],
  ["max_words_per_request", "Max words per generation", 1000],
  ["gtts_characters_per_unit", "Standard voice: characters…", 100, "…that cost the tokens below"],
  ["gtts_tokens_per_unit", "…cost this many tokens", 1],
  ["free_gtts_characters_per_unit", "Standard voice, free tokens: characters…", 10],
  ["free_gtts_tokens_per_unit", "…cost this many free tokens", 1],
  ["clone_characters_per_unit", "Preset voice: characters…", 1],
  ["clone_tokens_per_unit", "…cost this many tokens", 1],
  ["preview_character_limit", "Preview character limit (max 100)", 100],
  ["preview_unit_cost", "Preview cost (tokens)", 10],
];
const FLAGS: [string, string, boolean][] = [
  ["is_active", "Active", true],
  ["is_free", "Free plan", false],
  ["is_default", "Default for new users", false],
  ["gtts_enabled", "Standard voices", true],
  ["clone_enabled", "Preset voice engine", true],
  ["librosa_enabled", "Librosa engine", true],
  ["developer_api_enabled", "Developer API", true],
  ["preview_enabled", "Previews", true],
];

type Form = Record<string, string | boolean>;
const blank = (): Form => ({ name: "", currency: "NGN", ...Object.fromEntries(NUMBERS.map(([k, , d]) => [k, String(d)])), ...Object.fromEntries(FLAGS.map(([k, , d]) => [k, d])) });
const fromPlan = (p: Row): Form => {
  const f = blank();
  for (const k of Object.keys(f)) if (p[k] !== undefined && p[k] !== null) f[k] = typeof f[k] === "boolean" ? !!p[k] : String(p[k]);
  return f;
};

export function PlansAdmin({ plans }: { plans: Row[] }) {
  const { call, busy } = useAdminCall();
  const [editing, setEditing] = useState<string | null>(null);
  const [f, setF] = useState<Form>(blank);
  /** The plan as loaded, so an edit sends only what changed (the list doesn't return every field). */
  const [orig, setOrig] = useState<Form | null>(null);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const body: Record<string, unknown> = { name: String(f.name).trim(), currency: String(f.currency).trim().toUpperCase() };
    for (const [k] of NUMBERS) body[k] = Number(f[k]);
    for (const [k] of FLAGS) body[k] = !!f[k];
    if (editing && orig) {
      for (const k of Object.keys(body)) if (String(body[k]) === String(k === "currency" ? String(orig[k]).toUpperCase() : orig[k])) delete body[k];
      if (!Object.keys(body).length) {
        setEditing(null);
        setF(blank());
        return;
      }
    }
    const ok = editing ? await call("PATCH", `/plans/${editing}`, body, "Plan saved.") : await call("POST", "/plans", body, "Plan created.");
    if (ok) {
      setEditing(null);
      setOrig(null);
      setF(blank());
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <DataTable
        rows={plans}
        columns={["name", "price_minor", "monthly_allowance", "free_token_allowance", "max_words_per_request", "clone_enabled", "is_default", "is_active"]}
        empty="No plans yet."
        actions={(p) => (
          <div style={{ display: "inline-flex", gap: 6 }}>
            <button
              className="btn btn-quiet btn-sm"
              onClick={() => {
                setEditing(String(p.id));
                setF(fromPlan(p));
                setOrig(fromPlan(p));
                document.getElementById("plan-form")?.scrollIntoView({ behavior: "smooth" });
              }}
            >
              Edit
            </button>
            <button
              className="btn btn-quiet btn-sm"
              disabled={busy}
              onClick={() => {
                if (confirm(`Delete the ${String(p.name)} plan? Users on it may need moving first.`)) call("DELETE", `/plans/${p.id}`, undefined, "Plan deleted.");
              }}
            >
              Delete
            </button>
          </div>
        )}
      />

      <form id="plan-form" onSubmit={save} style={{ display: "flex", flexDirection: "column", gap: 14, scrollMarginTop: 90 }}>
        <h3 style={{ fontSize: 15, fontWeight: 650 }}>{editing ? `Edit plan #${editing}` : "New plan"}</h3>
        <div style={grid}>
          <Field label="Name">
            <input className="input" required maxLength={80} value={String(f.name)} onChange={(e) => setF({ ...f, name: e.target.value })} />
          </Field>
          <Field label="Currency" hint="3 letters, e.g. NGN or USD">
            <input className="input" required minLength={3} maxLength={3} value={String(f.currency)} onChange={(e) => setF({ ...f, currency: e.target.value })} />
          </Field>
          {NUMBERS.map(([k, l, , hint]) => (
            <Field key={k} label={l} hint={hint}>
              <input className="input" inputMode="numeric" required value={String(f[k])} onChange={(e) => setF({ ...f, [k]: e.target.value.replace(/\D/g, "") })} />
            </Field>
          ))}
        </div>
        <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
          {FLAGS.map(([k, l]) => (
            <label key={k} style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 14 }}>
              <input type="checkbox" checked={!!f[k]} onChange={(e) => setF({ ...f, [k]: e.target.checked })} />
              {l}
            </label>
          ))}
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button className="btn btn-primary" disabled={busy}>
            {busy ? "Saving…" : editing ? "Save plan" : "Create plan"}
          </button>
          {editing && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setEditing(null);
                setF(blank());
              }}
            >
              Cancel
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
