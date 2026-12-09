"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/Icon";
import { useToast } from "@/components/toast";
import type { BackendPlan } from "@/lib/cvapi";
import { track } from "@/lib/track";

const check = <Icon name="check" size={16} style={{ color: "var(--ok)" }} />;
const dash = <span className="dim" style={{ width: 16, textAlign: "center" }}>—</span>;

function price(p: BackendPlan) {
  if (p.is_free || !p.price_minor) return "Free";
  try {
    return new Intl.NumberFormat("en-NG", { style: "currency", currency: p.currency || "NGN", maximumFractionDigits: 0 }).format(p.price_minor / 100);
  } catch {
    return `${(p.price_minor / 100).toLocaleString()} ${p.currency}`;
  }
}

export function PlansClient({ plans, current }: { plans: BackendPlan[]; current: string }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState<number | null>(null);

  const buy = async (p: BackendPlan) => {
    track("upgrade_click", { from: "plans", plan: p.name });
    setBusy(p.id);
    const res = await fetch("/api/plans/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ planId: p.id }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setBusy(null);
      return toast(data.error ?? "Couldn't start checkout. Try again.", "error");
    }
    if (data.url) {
      window.location.href = data.url;
      return;
    }
    setBusy(null);
    toast(`You're on ${p.name}.`, "ok");
    router.push("/account");
    router.refresh();
  };

  if (!plans.length) {
    return (
      <div className="card empty-out" style={{ padding: 32 }}>
        <b>Plans aren&apos;t available right now</b>
        <span className="muted">Please check back in a little while.</span>
      </div>
    );
  }

  return (
    <div className="grid-3" style={{ width: "100%", alignItems: "stretch" }}>
      {plans.map((p) => {
        const mine = p.name.toLowerCase() === current.toLowerCase();
        const tokens = p.is_free ? p.free_token_allowance : p.monthly_allowance;
        const perToken = p.is_free ? p.free_gtts_characters_per_unit : p.gtts_characters_per_unit;
        return (
          <div key={p.id} className={`card plan ${mine ? "is-hot" : ""}`}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <b>{p.name}</b>
              {mine && <span className="badge badge-accent">Your plan</span>}
            </div>
            <div className="price">
              {price(p)}
              {!p.is_free && p.price_minor > 0 && (
                <span className="muted" style={{ fontSize: 15, fontWeight: 500, letterSpacing: 0 }}>
                  {" "}
                  / month
                </span>
              )}
            </div>
            <span className="muted" style={{ fontSize: 14 }}>
              {tokens.toLocaleString()} tokens a month · {perToken.toLocaleString()} characters per token
            </span>
            <ul className="list">
              <li>{check}Up to {p.max_words_per_request.toLocaleString()} words per generation</li>
              <li>{p.gtts_enabled ? check : dash}13 English accents</li>
              <li>{p.clone_enabled ? check : dash}<span className={p.clone_enabled ? undefined : "dim"}>Your own cloned voice</span></li>
              <li>{p.developer_api_enabled ? check : dash}<span className={p.developer_api_enabled ? undefined : "dim"}>Developer API key</span></li>
              <li>{p.is_free ? dash : check}<span className={p.is_free ? "dim" : undefined}>Commercial use</span></li>
            </ul>
            {mine ? (
              <span className="btn btn-ghost btn-block" style={{ marginTop: "auto" }} aria-disabled>
                Current plan
              </span>
            ) : p.is_free ? (
              <span className="btn btn-ghost btn-block" style={{ marginTop: "auto" }} aria-disabled>
                Included
              </span>
            ) : (
              <button className="btn btn-primary btn-block" style={{ marginTop: "auto" }} onClick={() => buy(p)} disabled={busy !== null}>
                {busy === p.id ? "Opening checkout…" : `Choose ${p.name}`}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
