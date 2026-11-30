"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { track } from "@/lib/track";
import { Brand } from "./AppShell";
import { gradAt, Ribbons } from "./brand";
import { Logo } from "./Logo";
import { Icon } from "./Icon";
import { ThemeToggle } from "./theme";

type Mode = "login" | "signup";
type Method = "email" | "phone";

function safeNext(n: string | null) {
  return n && n.startsWith("/") && !n.startsWith("//") ? n : "/studio";
}

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const sp = useSearchParams();
  const next = safeNext(sp.get("next"));
  const [method, setMethod] = useState<Method>("email");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [phone, setPhone] = useState("");
  const [sentTo, setSentTo] = useState<{ phone: string; masked: string } | null>(null);
  const [code, setCode] = useState<string[]>(Array(6).fill(""));
  const [cooldown, setCooldown] = useState(0);
  const [err, setErr] = useState<{ text: string; field?: string; action?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(0);
  const boxes = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const fail = (text: string, field?: string, action?: string) => {
    setErr({ text, field, action });
    setShake((s) => s + 1);
  };

  const done = () => {
    track(mode === "signup" ? "sign_up" : "sign_in", { method });
    router.push(next);
    router.refresh();
  };

  const post = async (url: string, body: unknown) => {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, data };
  };

  const submitEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return fail("Enter an email like name@example.com.", "email");
    if (mode === "signup" && password.length < 8) return fail("Use at least 8 characters for your password.", "password");
    if (!password) return fail("Enter your password.", "password");
    setBusy(true);
    const r = await post(mode === "signup" ? "/api/auth/signup" : "/api/auth/login", { email, password });
    setBusy(false);
    if (!r.ok) return fail(r.data.error ?? "Something went wrong. Try again.", r.data.field, r.data.action);
    done();
  };

  const sendCode = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setErr(null);
    setBusy(true);
    const r = await post("/api/auth/phone/start", { phone });
    setBusy(false);
    if (!r.ok) return fail(r.data.error ?? "Couldn't send the code. Try again.", "phone");
    setSentTo({ phone: r.data.phone, masked: r.data.masked });
    setCode(Array(6).fill(""));
    setCooldown(30);
    setTimeout(() => boxes.current[0]?.focus(), 50);
  };

  const verify = async (digits: string) => {
    if (!sentTo) return;
    setErr(null);
    setBusy(true);
    const r = await post("/api/auth/phone/verify", { phone: sentTo.phone, code: digits });
    setBusy(false);
    if (!r.ok) {
      fail(r.data.error ?? "That code isn't right.", "code");
      setCode(Array(6).fill(""));
      boxes.current[0]?.focus();
      return;
    }
    done();
  };

  const setDigit = (i: number, v: string) => {
    const d = v.replace(/\D/g, "");
    if (d.length > 1) {
      // Pasted the whole code.
      const all = d.slice(0, 6).split("");
      const filled = [...all, ...Array(6 - all.length).fill("")];
      setCode(filled);
      boxes.current[Math.min(all.length, 5)]?.focus();
      if (all.length === 6) verify(all.join(""));
      return;
    }
    const nextCode = [...code];
    nextCode[i] = d;
    setCode(nextCode);
    if (d && i < 5) boxes.current[i + 1]?.focus();
    if (nextCode.every(Boolean)) verify(nextCode.join(""));
  };

  const strength = password.length === 0 ? 0 : password.length < 8 ? 1 : /[A-Z]/.test(password) && /\d/.test(password) && password.length >= 10 ? 3 : 2;
  const idx = method === "email" ? 0 : 1;

  return (
    <div className="auth">
      <section className="auth-form">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <Brand />
          <ThemeToggle />
        </div>
        <div className="rise" style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 12 }}>
          <h1 className="display" style={{ fontSize: 34 }}>
            {mode === "signup" ? "Create your account" : "Welcome back"}
          </h1>
          <p className="muted">{mode === "signup" ? "Start free. Anything you typed in the studio is kept." : "Log in to pick up where you left off."}</p>
        </div>

        <div className="seg rise" role="tablist" aria-label="Sign-in method" style={{ ["--d" as string]: 1 } as React.CSSProperties}>
          <span className="seg-thumb" style={{ width: "calc((100% - 8px) / 2)", transform: `translateX(${idx * 100}%)` }} />
          {(["email", "phone"] as Method[]).map((m) => (
            <button
              key={m}
              role="tab"
              aria-selected={method === m}
              onClick={() => {
                setMethod(m);
                setErr(null);
              }}
            >
              <Icon name={m === "email" ? "mail" : "phone"} size={16} />
              {m === "email" ? "Email" : "Phone code"}
            </button>
          ))}
        </div>

        <div key={`${method}-${shake}`} className={shake ? "shake" : undefined}>
          {method === "email" ? (
            <form onSubmit={submitEmail} noValidate style={{ display: "flex", flexDirection: "column", gap: 16 }} className="rise">
              <div className="field">
                <label className="label" htmlFor="email">
                  Email
                </label>
                <input
                  id="email"
                  className="input"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  aria-invalid={err?.field === "email"}
                  aria-describedby={err?.field === "email" ? "auth-err" : undefined}
                />
              </div>
              <div className="field">
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <label className="label" htmlFor="password">
                    Password
                  </label>
                  {mode === "login" && (
                    <Link href="/reset" className="link" style={{ fontSize: 13 }}>
                      Forgot password?
                    </Link>
                  )}
                </div>
                <div style={{ position: "relative" }}>
                  <input
                    id="password"
                    className="input"
                    style={{ paddingRight: 52 }}
                    type={showPw ? "text" : "password"}
                    autoComplete={mode === "signup" ? "new-password" : "current-password"}
                    placeholder={mode === "signup" ? "At least 8 characters" : "Your password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    aria-invalid={err?.field === "password"}
                  />
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ position: "absolute", right: 5, top: 5 }}
                    aria-label={showPw ? "Hide password" : "Show password"}
                    onClick={() => setShowPw(!showPw)}
                  >
                    <Icon name={showPw ? "eyeOff" : "eye"} size={18} />
                  </button>
                </div>
                {mode === "signup" && password && (
                  <div style={{ display: "flex", gap: 6, alignItems: "center" }} aria-live="polite">
                    {[1, 2, 3].map((n) => (
                      <span
                        key={n}
                        style={{
                          flex: 1,
                          height: 4,
                          borderRadius: 4,
                          background: strength >= n ? (strength === 1 ? "var(--danger)" : strength === 2 ? "var(--accent)" : "var(--ok)") : "var(--line)",
                          transition: "background-color 240ms",
                        }}
                      />
                    ))}
                    <span className="dim" style={{ fontSize: 12, minWidth: 54, textAlign: "right" }}>
                      {["", "Too short", "Good", "Strong"][strength]}
                    </span>
                  </div>
                )}
              </div>
              {err && <ErrorLine err={err} mode={mode} />}
              <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={busy}>
                {busy ? <Spinner /> : mode === "signup" ? "Create free account" : "Log in"}
              </button>
            </form>
          ) : !sentTo ? (
            <form onSubmit={sendCode} noValidate style={{ display: "flex", flexDirection: "column", gap: 16 }} className="rise">
              <div className="field">
                <label className="label" htmlFor="phone">
                  Phone number
                </label>
                <input
                  id="phone"
                  className="input"
                  type="tel"
                  autoComplete="tel"
                  inputMode="tel"
                  placeholder="0801 234 5678"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  aria-invalid={err?.field === "phone"}
                />
                <span className="field-hint">We&apos;ll text you a 6-digit code. Nigerian numbers only for now.</span>
              </div>
              {err && <ErrorLine err={err} mode={mode} />}
              <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={busy || phone.replace(/\D/g, "").length < 10}>
                {busy ? <Spinner /> : "Send me a code"}
              </button>
            </form>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }} className="rise">
              <p className="muted" style={{ fontSize: 14 }}>
                Enter the code we sent to <b style={{ color: "var(--text)" }}>{sentTo.masked}</b>.{" "}
                <button className="link" onClick={() => setSentTo(null)}>
                  Change number
                </button>
              </p>
              <div className="otp" role="group" aria-label="6-digit code">
                {code.map((d, i) => (
                  <input
                    key={i}
                    ref={(el) => {
                      boxes.current[i] = el;
                    }}
                    className="input"
                    inputMode="numeric"
                    autoComplete={i === 0 ? "one-time-code" : "off"}
                    maxLength={6}
                    aria-label={`Digit ${i + 1}`}
                    value={d}
                    aria-invalid={err?.field === "code"}
                    onChange={(e) => setDigit(i, e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Backspace" && !code[i] && i > 0) boxes.current[i - 1]?.focus();
                    }}
                    disabled={busy}
                  />
                ))}
              </div>
              {err && <ErrorLine err={err} mode={mode} />}
              <button className="btn btn-ghost" disabled={cooldown > 0 || busy} onClick={() => sendCode()}>
                {busy ? <Spinner /> : cooldown > 0 ? `Send a new code in ${cooldown}s` : "Send a new code"}
              </button>
            </div>
          )}
        </div>

        <div className="or">or</div>
        <p className="muted" style={{ textAlign: "center", fontSize: 14 }}>
          {mode === "signup" ? "Already have an account? " : "New to ContentVoice? "}
          <Link className="link" href={`/${mode === "signup" ? "login" : "signup"}${next !== "/studio" ? `?next=${encodeURIComponent(next)}` : ""}`}>
            {mode === "signup" ? "Log in" : "Create a free account"}
          </Link>
        </p>
        <p className="dim" style={{ textAlign: "center", fontSize: 12 }}>
          By continuing you agree to the{" "}
          <Link className="link" href="/licence" style={{ fontSize: 12 }}>
            licence and terms
          </Link>
          .
        </p>
      </section>
      <AuthVisual />
    </div>
  );
}

function ErrorLine({ err, mode }: { err: { text: string; action?: string }; mode: Mode }) {
  return (
    <div id="auth-err" className="field-err" role="alert">
      <Icon name="alert" size={16} />
      <span>
        {err.text}{" "}
        {err.action === "login" && mode === "signup" && (
          <Link href="/login" className="link">
            Log in
          </Link>
        )}
      </span>
    </div>
  );
}

function Spinner() {
  return (
    <svg className="spin" width="20" height="20" viewBox="0 0 24 24" aria-label="Working">
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2.5" strokeDasharray="40 60" strokeLinecap="round" />
    </svg>
  );
}

function AuthVisual() {
  return (
    <aside className="auth-visual" aria-hidden="true">
      <Ribbons className="auth-ribbons" />
      <div style={{ position: "relative", zIndex: 1 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 18, alignItems: "flex-start" }}>
          <Logo size={40} intro reactive />
          <span className="tagline-pill">A Maekandex product</span>
        </div>
      </div>
      <div style={{ position: "relative", zIndex: 1, display: "flex", flexDirection: "column", gap: 14 }}>
        <h2 className="display" style={{ fontSize: "clamp(40px, 4.4vw, 64px)", lineHeight: 1 }}>
          Your voice.
          <br />
          <span className="grad-text">Our technology.</span>
        </h2>
        <p className="muted" style={{ fontSize: 17, maxWidth: 420 }}>
          Expressive voices in Nigerian English, Yorùbá, Hausa and more. Every voice deserves to be heard.
        </p>
      </div>
      <div className="card" style={{ position: "relative", zIndex: 1, padding: 18, display: "flex", alignItems: "center", gap: 14, backdropFilter: "blur(14px)", background: "color-mix(in srgb, var(--surface) 80%, transparent)" }}>
        <span className="gen-circle is-ready" style={{ width: 48, height: 48, flexBasis: 48, margin: 0 }}>
          <Icon name="play" size={20} />
        </span>
        <div className="eq is-idle" style={{ height: 34, flex: 1 }}>
          {Array.from({ length: 30 }, (_, i) => (
            <i key={i} style={{ height: `${Math.round(30 + Math.abs(Math.sin(i * 0.6)) * 70)}%`, background: gradAt(i / 29), ["--i" as string]: String(i) } as React.CSSProperties} />
          ))}
        </div>
      </div>
    </aside>
  );
}
