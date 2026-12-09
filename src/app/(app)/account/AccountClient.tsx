"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/Icon";
import { ThemePicker } from "@/components/theme";
import { useToast } from "@/components/toast";
import { UsageMeter, type UsageView } from "@/components/UsageMeter";
import type { BackendPayment, LedgerEntry } from "@/lib/cvapi";

type PlanView = { name: string; free: boolean; developerApi: boolean };

const date = (iso: string) => new Date(iso).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" });
function money(minor: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-NG", { style: "currency", currency: currency || "NGN" }).format(minor / 100);
  } catch {
    return `${(minor / 100).toLocaleString()} ${currency}`;
  }
}

export function AccountClient({
  who,
  plan,
  usage,
  payments,
  ledger,
}: {
  who: { email: string; name: string };
  plan: PlanView;
  usage: UsageView;
  payments: BackendPayment[];
  ledger: LedgerEntry[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [pw, setPw] = useState({ current: "", next: "" });
  const [pwErr, setPwErr] = useState("");
  const [pwBusy, setPwBusy] = useState(false);
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [keyBusy, setKeyBusy] = useState(false);

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwErr("");
    if (pw.next.length < 8) return setPwErr("Use at least 8 characters for your new password.");
    setPwBusy(true);
    const res = await fetch("/api/account/password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(pw) });
    const data = await res.json().catch(() => ({}));
    setPwBusy(false);
    if (!res.ok) return setPwErr(data.error ?? "Couldn't change your password. Try again.");
    setPw({ current: "", next: "" });
    toast("Password changed.", "ok");
  };

  const keyAction = async (method: "POST" | "DELETE") => {
    if (method === "POST" && !confirm("Make a new API key? Your old key stops working straight away.")) return;
    if (method === "DELETE" && !confirm("Turn off your API key? Apps using it will stop working.")) return;
    setKeyBusy(true);
    const res = await fetch("/api/account/api-key", { method });
    const data = await res.json().catch(() => ({}));
    setKeyBusy(false);
    if (!res.ok) return toast(data.error ?? "That didn't work. Try again.", "error");
    if (method === "POST") setApiKey(data.key);
    else {
      setApiKey(null);
      toast("API key turned off.", "ok");
    }
  };

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  };

  return (
    <div className="editor" style={{ maxWidth: 860 }}>
      <header className="rise" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <div className="eyebrow">Settings</div>
        <h1 className="display h1">Settings</h1>
      </header>

      <section className="card rise" style={{ ["--d" as string]: 1, padding: 24, display: "flex", flexDirection: "column", gap: 18 } as React.CSSProperties}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16, flexWrap: "wrap" }}>
          <div>
            <div className="muted" style={{ fontSize: 13 }}>
              Current plan
            </div>
            <div className="display" style={{ fontSize: 30, marginTop: 4 }}>
              {plan.name}
            </div>
          </div>
          <Link href="/plans" className="btn btn-primary">
            {plan.free ? "Upgrade" : "Change plan"}
          </Link>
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
        <h2 style={{ fontSize: 16, fontWeight: 650 }}>Account</h2>
        <div className="kv">
          <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Icon name="account" size={17} /> Name
          </span>
          <b>{who.name || "—"}</b>
        </div>
        <div className="kv">
          <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Icon name="mail" size={17} /> Email
          </span>
          <b>{who.email}</b>
        </div>
        <form onSubmit={changePassword} noValidate style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 420, marginTop: 6 }}>
          <h3 style={{ fontSize: 14, fontWeight: 650 }}>Change password</h3>
          <input className="input" type="password" autoComplete="current-password" placeholder="Current password" aria-label="Current password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
          <input className="input" type="password" autoComplete="new-password" placeholder="New password (8+ characters)" aria-label="New password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
          {pwErr && (
            <div className="field-err" role="alert">
              <Icon name="alert" size={16} /> {pwErr}
            </div>
          )}
          <button className="btn btn-ghost" style={{ alignSelf: "flex-start" }} disabled={pwBusy || !pw.current || !pw.next}>
            {pwBusy ? "Saving…" : "Change password"}
          </button>
        </form>
      </section>

      {plan.developerApi && (
        <section className="card rise" style={{ ["--d" as string]: 4, padding: 24, display: "flex", flexDirection: "column", gap: 12 } as React.CSSProperties}>
          <h2 style={{ fontSize: 16, fontWeight: 650, display: "flex", alignItems: "center", gap: 8 }}>
            <Icon name="code" size={18} /> Developer API
          </h2>
          <p className="muted" style={{ fontSize: 14 }}>
            Use an API key to generate speech from your own apps. It uses the same tokens as the studio. We only show a key once, so copy it somewhere safe.
          </p>
          {apiKey && (
            <div className="notice notice-ok" style={{ alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <code style={{ wordBreak: "break-all", flex: 1, fontSize: 13 }}>{apiKey}</code>
              <button
                className="btn btn-quiet btn-sm"
                onClick={() => navigator.clipboard.writeText(apiKey).then(() => toast("Key copied.", "ok"))}
              >
                <Icon name="copy" size={15} /> Copy
              </button>
            </div>
          )}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button className="btn btn-ghost" disabled={keyBusy} onClick={() => keyAction("POST")}>
              Make a new key
            </button>
            <button className="btn btn-quiet" disabled={keyBusy} onClick={() => keyAction("DELETE")}>
              Turn off my key
            </button>
          </div>
        </section>
      )}

      <section className="card rise" style={{ ["--d" as string]: 5, padding: 24, display: "flex", flexDirection: "column", gap: 12 } as React.CSSProperties}>
        <h2 style={{ fontSize: 16, fontWeight: 650 }}>Token history</h2>
        {ledger.length === 0 ? (
          <p className="muted" style={{ fontSize: 14 }}>
            Nothing yet.
          </p>
        ) : (
          <div className="table-box" style={{ border: 0 }}>
            <table className="table" style={{ minWidth: 480 }}>
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">What</th>
                  <th scope="col" style={{ textAlign: "right" }}>
                    Tokens
                  </th>
                  <th scope="col" style={{ textAlign: "right" }}>
                    Balance
                  </th>
                </tr>
              </thead>
              <tbody>
                {ledger.map((l) => (
                  <tr key={l.id}>
                    <td>{date(l.created_at)}</td>
                    <td>{l.description || l.type.replace(/_/g, " ")}</td>
                    <td className="num" style={{ textAlign: "right", color: l.units_delta < 0 ? undefined : "var(--ok)" }}>
                      {l.units_delta > 0 ? "+" : ""}
                      {l.units_delta.toLocaleString()}
                    </td>
                    <td className="num dim" style={{ textAlign: "right" }}>
                      {l.balance_after.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card rise" style={{ ["--d" as string]: 6, padding: 24, display: "flex", flexDirection: "column", gap: 12 } as React.CSSProperties}>
        <h2 style={{ fontSize: 16, fontWeight: 650 }}>Payments</h2>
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
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td>{date(p.created_at)}</td>
                    <td>{p.plan ?? "—"}</td>
                    <td className="num">{money(p.amount_minor, p.currency)}</td>
                    <td className="dim" style={{ fontSize: 13, textTransform: "capitalize" }}>
                      {p.status}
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
