"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Brand } from "@/components/AppShell";
import { useToast } from "@/components/toast";

export function AdminLogin() {
  const router = useRouter();
  const sp = useSearchParams();
  const toast = useToast();
  const next = sp.get("next")?.startsWith("/admin") ? sp.get("next")! : "/admin";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = await fetch("/api/admin-auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return toast(data.error ?? "Sign-in failed. Try again.", "error");
    router.push(next);
    router.refresh();
  };
  return (
    <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 24 }}>
      <div className="card rise" style={{ width: "100%", maxWidth: 420, padding: 28, display: "flex", flexDirection: "column", gap: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <Brand />
          <span className="badge badge-accent">Admin</span>
        </div>
        <div>
          <h1 className="display" style={{ fontSize: 28 }}>
            Admin sign-in
          </h1>
          <p className="muted" style={{ marginTop: 6 }}>
            Use your ContentVoice admin account. It&apos;s separate from your app login.
          </p>
        </div>
        <form onSubmit={submit} noValidate style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <label className="field">
            <span className="label">Email</span>
            <input className="input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="field">
            <span className="label">Password</span>
            <input className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          <button className="btn btn-primary btn-lg" disabled={busy || !email || !password}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
          <Link href="/studio" className="link" style={{ textAlign: "center", fontSize: 14 }}>
            Back to the app
          </Link>
          <Link href="/admin/setup" className="dim" style={{ textAlign: "center", fontSize: 13 }}>
            First time setting up? Create the first admin
          </Link>
        </form>
      </div>
    </main>
  );
}
