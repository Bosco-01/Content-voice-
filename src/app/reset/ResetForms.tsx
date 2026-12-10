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
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const call = async (method: "POST" | "PUT", body: object) => {
    setErr("");
    setBusy(true);
    const res = await fetch("/api/auth/reset", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) setErr(data.error ?? "Something went wrong. Try again.");
    return res.ok;
  };
  const requestCode = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (await call("POST", { email })) setSent(true);
  };
  const confirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw.length < 8) return setErr("Use at least 8 characters for your password.");
    if (await call("PUT", { email, code, password: pw })) {
      router.push("/studio");
      router.refresh();
    }
  };
  const errBox = err && (
    <div className="field-err" role="alert">
      <Icon name="alert" size={16} /> {err}
    </div>
  );
  if (sent)
    return (
      <Frame title="Check your email" sub={`If ${email} has an account, we've sent it a reset code. Enter it below with your new password.`}>
        <form onSubmit={confirm} noValidate style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="field">
            <label className="label" htmlFor="code">
              Code from the email
            </label>
            <input id="code" className="input" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value.trim())} placeholder="Paste the code from the email" aria-invalid={err.includes("code")} />
          </div>
          <div className="field">
            <label className="label" htmlFor="pw">
              New password
            </label>
            <input id="pw" className="input" type="password" autoComplete="new-password" placeholder="At least 8 characters" value={pw} onChange={(e) => setPw(e.target.value)} />
          </div>
          {errBox}
          <button className="btn btn-primary btn-lg" disabled={busy || !code || !pw}>
            {busy ? "Saving…" : "Save and sign in"}
          </button>
          <p className="muted" style={{ textAlign: "center", fontSize: 14 }}>
            No email? Check spam, or{" "}
            <button type="button" className="link" onClick={() => requestCode()} disabled={busy}>
              send a new code
            </button>
            .
          </p>
        </form>
      </Frame>
    );
  return (
    <Frame title="Reset your password" sub="We'll email you a code to choose a new one.">
      <form onSubmit={requestCode} noValidate style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div className="field">
          <label className="label" htmlFor="email">
            Email
          </label>
          <input id="email" className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!err} />
        </div>
        {errBox}
        <button className="btn btn-primary btn-lg" disabled={busy || !email}>
          {busy ? "Sending…" : "Send reset code"}
        </button>
        <Link href="/login" className="link" style={{ textAlign: "center", fontSize: 14 }}>
          Back to log in
        </Link>
      </form>
    </Frame>
  );
}
