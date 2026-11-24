"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Brand } from "@/components/AppShell";
import { Icon } from "@/components/Icon";

function Frame({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 24 }}>
      <div className="card rise" style={{ width: "100%", maxWidth: 440, padding: 28, display: "flex", flexDirection: "column", gap: 18 }}>
        <Brand />
        <div>
          <h1 className="display" style={{ fontSize: 28 }}>
            {title}
          </h1>
          <p className="muted" style={{ marginTop: 6 }}>
            {sub}
          </p>
        </div>
        {children}
      </div>
    </main>
  );
}

export function RequestReset() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setBusy(true);
    const res = await fetch("/api/auth/reset", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setErr(data.error ?? "Something went wrong. Try again.");
    setSent(true);
  };
  if (sent)
    return (
      <Frame title="Check your email" sub={`If ${email} has an account, a reset link is on its way. It works for one hour.`}>
        <div className="notice notice-ok">
          <Icon name="check" size={18} /> Don&apos;t see it? Check your spam folder.
        </div>
        <Link href="/login" className="btn btn-ghost">
          Back to log in
        </Link>
      </Frame>
    );
  return (
    <Frame title="Reset your password" sub="We'll email you a link to choose a new one.">
      <form onSubmit={submit} noValidate style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div className="field">
          <label className="label" htmlFor="email">
            Email
          </label>
          <input id="email" className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!err} />
        </div>
        {err && (
          <div className="field-err" role="alert">
            <Icon name="alert" size={16} /> {err}
          </div>
        )}
        <button className="btn btn-primary btn-lg" disabled={busy || !email}>
          {busy ? "Sending…" : "Send reset link"}
        </button>
        <Link href="/login" className="link" style={{ textAlign: "center", fontSize: 14 }}>
          Back to log in
        </Link>
      </form>
    </Frame>
  );
}

export function SetPassword({ token }: { token: string }) {
  const router = useRouter();
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw.length < 8) return setErr("Use at least 8 characters for your password.");
    setBusy(true);
    const res = await fetch("/api/auth/reset", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, password: pw }) });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setErr(data.error ?? "Something went wrong. Try again.");
    router.push("/studio");
    router.refresh();
  };
  return (
    <Frame title="Choose a new password" sub="You'll be signed in straight after.">
      <form onSubmit={submit} noValidate style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div className="field">
          <label className="label" htmlFor="pw">
            New password
          </label>
          <input id="pw" className="input" type="password" autoComplete="new-password" placeholder="At least 8 characters" value={pw} onChange={(e) => setPw(e.target.value)} aria-invalid={!!err} />
        </div>
        {err && (
          <div className="field-err" role="alert">
            <Icon name="alert" size={16} /> {err}{" "}
            {err.includes("expired") && (
              <Link href="/reset" className="link">
                Get a new link
              </Link>
            )}
          </div>
        )}
        <button className="btn btn-primary btn-lg" disabled={busy}>
          {busy ? "Saving…" : "Save and sign in"}
        </button>
      </form>
    </Frame>
  );
}
