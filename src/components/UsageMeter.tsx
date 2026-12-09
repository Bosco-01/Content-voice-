"use client";

import Link from "next/link";
import { CountUp } from "./motion";

export type UsageView = { used: number; allowance: number; left: number; resetsAt: string; unit?: string };

export function UsageMeter({ usage, plan, compact }: { usage: UsageView; plan: string; compact?: boolean }) {
  const pct = Math.min(100, (usage.used / Math.max(1, usage.allowance)) * 100);
  const low = usage.left / Math.max(1, usage.allowance) < 0.1;
  const unit = usage.unit || "tokens";
  const resets = new Date(usage.resetsAt).toLocaleDateString("en-NG", { day: "numeric", month: "short" });
  if (compact) {
    return (
      <span className={`badge ${low ? "" : "badge-accent"}`} title={`Tops up ${resets}`} style={low ? { color: "var(--danger)" } : undefined}>
        <CountUp value={usage.left} /> {unit} left
      </span>
    );
  }
  return (
    <div className="card" style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
      <div className="muted" style={{ fontSize: 12, display: "flex", justifyContent: "space-between" }}>
        <span>{plan} plan</span>
        <span>Tops up {resets}</span>
      </div>
      <div style={{ fontSize: 20, fontWeight: 700 }}>
        <CountUp value={usage.left} />{" "}
        <span className="muted" style={{ fontSize: 13, fontWeight: 500 }}>
          {unit} left
        </span>
      </div>
      <div className={`meter ${low ? "is-low" : ""}`} role="meter" aria-valuemin={0} aria-valuemax={usage.allowance} aria-valuenow={usage.used} aria-label={`${unit} used`}>
        <i style={{ width: `${pct}%` }} />
      </div>
      {plan === "Free" && (
        <Link href="/plans" className="btn btn-primary btn-sm" style={{ marginTop: 4 }}>
          See paid plans
        </Link>
      )}
    </div>
  );
}
