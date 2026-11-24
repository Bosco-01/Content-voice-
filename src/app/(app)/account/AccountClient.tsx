"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/Icon";
import { ThemePicker } from "@/components/theme";
import { useToast } from "@/components/toast";
import { UsageMeter, type UsageView } from "@/components/UsageMeter";
import { naira } from "@/lib/plans";

type PlanView = { id: string; name: string; period: string | null; endsAt: string | null; cancelled: boolean };
type Pay = { id: string; plan: string; period: string; amountKobo: number; paidAt: string; ref: string };

const date = (iso: string) => new Date(iso).toLocaleDateString("en-NG", { day: "numeric", month: "long", year: "numeric" });

export function AccountClient({ who, plan, usage, payments }: { who: { email: string | null; phone: string | null }; plan: PlanView; usage: UsageView; payments: Pay[] }) {
  const router = useRouter();
  const toast = useToast();
  const [cancelled, setCancelled] = useState(plan.cancelled);
  const [saving, setSaving] = useState(false);
  const paid = plan.id !== "FREE";

  const setCancel = async (value: boolean) => {
    setSaving(true);
    const res = await fetch("/api/billing/cancel", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cancelled: value }) });
    setSaving(false);
    if (!res.ok) return toast("Couldn't save that. Try again.", "error");
    setCancelled(value);
    toast(value ? `Cancelled. You keep ${plan.name} until ${date(plan.endsAt!)}.` : "Renewal reminders are back on.", "ok");
  };

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  };

  return (
    <div className="editor" style={{ maxWidth: 860 }}>
      <header className="rise" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <div className="eyebrow">Account</div>
        <h1 className="display h1">Plan & settings</h1>
      </header>

      <section className="card rise" style={{ ["--d" as string]: 1, padding: 24, display: "flex", flexDirection: "column", gap: 18 } as React.CSSProperties}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16, flexWrap: "wrap" }}>
          <div>
            <div className="muted" style={{ fontSize: 13 }}>
              Current plan
            </div>
            <div className="display" style={{ fontSize: 30, marginTop: 4, display: "flex", alignItems: "center", gap: 10 }}>
              {plan.name}
              {paid && <span className="badge badge-accent">{plan.period === "ANNUAL" ? "Annual" : "Monthly"}</span>}
            </div>
            {paid && plan.endsAt && (
              <p className="muted" style={{ fontSize: 14, marginTop: 6 }}>
                {cancelled ? `Cancelled — access until ${date(plan.endsAt)}.` : `Active until ${date(plan.endsAt)}. Plans don't renew automatically; we'll remind you 3 days before.`}
              </p>
            )}
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Link href="/pricing" className="btn btn-primary">
              {paid ? "Renew or change plan" : "Upgrade"}
            </Link>
            {paid && (
              <button className="btn btn-ghost" disabled={saving} onClick={() => setCancel(!cancelled)}>
                {cancelled ? "Undo cancel" : "Cancel plan"}
              </button>
            )}
          </div>
        </div>
        <UsageMeter usage={usage} plan={plan.name} />
      </section>

      <section className="card rise" style={{ ["--d" as string]: 2, padding: 24, display: "flex", flexDirection: "column", gap: 16 } as React.CSSProperties}>
        <h2 style={{ fontSize: 16, fontWeight: 650 }}>Appearance</h2>
        <div style={{ maxWidth: 380 }}>
          <ThemePicker />
        </div>
      </section>

      <section className="card rise" style={{ ["--d" as string]: 3, padding: 24, display: "flex", flexDirection: "column", gap: 14 } as React.CSSProperties}>
        <h2 style={{ fontSize: 16, fontWeight: 650 }}>Sign-in</h2>
        <div className="kv">
          <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Icon name="mail" size={17} /> Email
          </span>
          <b>{who.email ?? "Not added"}</b>
        </div>
        <div className="kv">
          <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Icon name="phone" size={17} /> Phone
          </span>
          <b>{who.phone ?? "Not added"}</b>
        </div>
        {who.email && (
          <Link href="/reset" className="link" style={{ fontSize: 14 }}>
            Change password
          </Link>
        )}
      </section>

      <section className="card rise" style={{ ["--d" as string]: 4, padding: 24, display: "flex", flexDirection: "column", gap: 12 } as React.CSSProperties}>
        <h2 style={{ fontSize: 16, fontWeight: 650 }}>Receipts</h2>
        {payments.length === 0 ? (
          <p className="muted" style={{ fontSize: 14 }}>
            No payments yet.
          </p>
        ) : (
          <div className="table-box" style={{ border: 0 }}>
            <table className="table" style={{ minWidth: 480 }}>
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Plan</th>
                  <th scope="col">Amount</th>
                  <th scope="col">Reference</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td>{date(p.paidAt)}</td>
                    <td>
                      {p.plan} · {p.period === "ANNUAL" ? "Annual" : "Monthly"}
                    </td>
                    <td className="num">{naira(p.amountKobo)}</td>
                    <td className="dim" style={{ fontSize: 12 }}>
                      {p.ref}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <button className="btn btn-ghost" style={{ alignSelf: "flex-start" }} onClick={logout}>
        <Icon name="logout" size={18} /> Log out
      </button>
    </div>
  );
}
