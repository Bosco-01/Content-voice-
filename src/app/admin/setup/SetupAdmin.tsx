"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Brand } from "@/components/AppShell";
import { useToast } from "@/components/toast";

export function SetupAdmin() {
  const router = useRouter();
  const toast = useToast();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = await fetch("/api/admin-auth/bootstrap", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ full_name: fullName, email, password }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return toast(data.error ?? "Setup failed. Try again.", "error");
    toast("Admin account created. Sign in now.", "ok");
    router.push("/admin/login");
    router.refresh();
  };
  return (
    <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 24 }}>
      <div className="card rise" style={{ width: "100%", maxWidth: 420, padding: 28, display: "flex", flexDirection: "column", gap: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <Brand />
          <span className="badge badge-accent">Setup</span>
        </div>
        <div>
          <h1 className="display" style={{ fontSize: 28 }}>
            Create the first admin
          </h1>
          <p className="muted" style={{ marginTop: 6 }}>
            This only works when the backend has no admin accounts yet. After that, sign in or add admins from the panel.
          </p>
        </div>
        <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <label className="field">
            <span className="label">Full name</span>
            <input className="input" autoComplete="name" required maxLength={200} value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </label>
          <label className="field">
            <span className="label">Email</span>
            <input className="input" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="field">
            <span className="label">Password</span>
            <input className="input" type="password" autoComplete="new-password" required minLength={12} maxLength={128} value={password} onChange={(e) => setPassword(e.target.value)} />
            <span className="field-hint">12+ characters.</span>
          </label>
          <button className="btn btn-primary btn-lg" disabled={busy || !fullName || !email || password.length < 12}>
            {busy ? "Creating…" : "Create admin"}
          </button>
          <Link href="/admin/login" className="link" style={{ textAlign: "center", fontSize: 14 }}>
            Back to admin sign-in
          </Link>
        </form>
      </div>
    </main>
  );
}
