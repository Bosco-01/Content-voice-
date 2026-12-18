"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { track } from "@/lib/track";
import { useAudio } from "./audio";
import { Brand } from "./AppShell";
import { gradAt, Ribbons } from "./brand";
import { Footer, MarketingNav } from "./marketing";
import { Logo } from "./Logo";
import { Icon } from "./Icon";
import { ThemeToggle } from "./theme";
import { useToast } from "./toast";

type Mode = "login" | "signup";

function safeNext(n: string | null) {
  return n && n.startsWith("/") && !n.startsWith("//") ? n : "/studio";
}

export function AuthForm({ mode, promo }: { mode: Mode; promo: { slug: string; label: string } | null }) {
  const router = useRouter();
  const sp = useSearchParams();
  const next = safeNext(sp.get("next"));
  const toast = useToast();
  const [step, setStep] = useState<"credentials" | "verify">("credentials");
  const [email, setEmail] = useState("");
  const [pendingEmail, setPendingEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const fail = (text: string, action?: { label: string; href: string }) => {
    toast(text, "error", action);
    setShake((s) => s + 1);
  };

  const done = () => {
    track(mode === "signup" ? "sign_up" : "sign_in", { method: "email" });
    router.push(next);
    router.refresh();
  };

  const post = async (url: string, body: unknown) => {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, data };
  };

  const showVerify = (address: string, message: string) => {
    setPendingEmail(address);
    setCode("");
    setCooldown(0);
    setStep("verify");
    toast(message, "info");
  };

  const submitEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return fail("Enter an email like name@example.com.");
    if (mode === "signup" && password.length < 8) return fail("Use at least 8 characters for your password.");
    if (!password) return fail("Enter your password.");
    setBusy(true);
    const r = await post(mode === "signup" ? "/api/auth/signup" : "/api/auth/login", mode === "signup" ? { email, password, name } : { email, password });
    setBusy(false);

    if (r.data.verification_required || r.data.verify_required) {
      const address = String(r.data.email ?? email.trim().toLowerCase());
      return showVerify(address, r.data.message ?? r.data.error ?? `We sent a 6-digit verification code to ${address}.`);
    }
    if (!r.ok) {
      return fail(r.data.error ?? "Something went wrong. Try again.", r.data.action === "login" ? { label: "Log in", href: "/login" } : undefined);
    }
    done();
  };

  const submitCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = code.trim();
    if (!/^\d{6}$/.test(clean)) return fail("Enter the 6-digit code from the email.");
    setBusy(true);
    const v = await post("/api/auth/verify", { email: pendingEmail, code: clean });
    if (!v.ok) {
      setBusy(false);
      return fail(v.data.error ?? "That code didn't work. Check the email or send a new code.");
    }
    // Verified — sign in with the password they already entered.
    const login = await post("/api/auth/login", { email: pendingEmail, password });
    setBusy(false);
    if (!login.ok) {
      toast(login.data.error ?? "Email verified. Please log in.", "error", { label: "Log in", href: "/login" });
      return;
    }
    done();
  };

  const resend = async () => {
    if (busy || cooldown > 0) return;
    setBusy(true);
    const r = await post("/api/auth/resend", { email: pendingEmail });
    setBusy(false);
    if (!r.ok) return toast(r.data.error ?? "We couldn't resend the code. Try again.", "error");
    setCooldown(30);
    toast(`A new code is on its way to ${pendingEmail}.`, "ok");
  };

  const strength = password.length === 0 ? 0 : password.length < 8 ? 1 : /[A-Z]/.test(password) && /\d/.test(password) && password.length >= 10 ? 3 : 2;
  const verifying = step === "verify";

  return (
    <>
      <MarketingNav signedIn={false} />
      <div className="auth">
      <section className="auth-form">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <Brand />
          <ThemeToggle />
        </div>
        <div className="rise" style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 12 }}>
          <h1 className="display" style={{ fontSize: 34 }}>
            {verifying ? "Check your email" : mode === "signup" ? "Create your account" : "Welcome back"}
          </h1>
          <p className="muted">
            {verifying ? (
              <>
                We sent a 6-digit code to <b style={{ color: "var(--text)" }}>{pendingEmail}</b>. Enter it below to verify your email and sign in.
              </>
            ) : mode === "signup" ? (
              "Start free. Anything you typed in the studio is kept."
            ) : (
              "Log in to pick up where you left off."
            )}
          </p>
        </div>

        <div key={shake} className={shake ? "shake" : undefined}>
          {verifying ? (
            <form onSubmit={submitCode} noValidate className="rise" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div className="field">
                <label className="label" htmlFor="verification-code">
                  Verification code
                </label>
                <input
                  id="verification-code"
                  className="input"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  autoFocus
                  maxLength={6}
                  placeholder="123456"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  style={{ textAlign: "center", fontSize: 24, letterSpacing: "0.35em", fontWeight: 650, fontVariantNumeric: "tabular-nums" }}
                />
              </div>
              <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={busy || code.length !== 6}>
                {busy ? <Spinner /> : "Verify email"}
              </button>
              <p className="muted" style={{ textAlign: "center", fontSize: 14 }}>
                No code? Check spam, or{" "}
                <button type="button" className="link" onClick={resend} disabled={busy || cooldown > 0}>
                  {cooldown > 0 ? `send a new code in ${cooldown}s` : "send a new code"}
                </button>
                .
              </p>
              <button
                type="button"
                className="link"
                style={{ fontSize: 14, alignSelf: "center" }}
                onClick={() => {
                  setStep("credentials");
                  setCode("");
                }}
              >
                Use a different email
              </button>
            </form>
          ) : (
            <form onSubmit={submitEmail} noValidate className="rise" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {mode === "signup" && (
                <div className="field">
                  <label className="label" htmlFor="name">
                    Your name
                  </label>
                  <input id="name" className="input" autoComplete="name" placeholder="Ada Okafor" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
                </div>
              )}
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
              <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={busy}>
                {busy ? <Spinner /> : mode === "signup" ? "Create free account" : "Log in"}
              </button>
            </form>
          )}
        </div>

        {!verifying && (
          <>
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
          </>
        )}
      </section>
      <AuthVisual promo={promo} />
      </div>
      <Footer />
    </>
  );
}

function Spinner() {
  return (
    <svg className="spin" width="20" height="20" viewBox="0 0 24 24" aria-label="Working">
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2.5" strokeDasharray="40 60" strokeLinecap="round" />
    </svg>
  );
}

function AuthVisual({ promo }: { promo: { slug: string; label: string } | null }) {
  return (
    <aside className="auth-visual">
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
          Natural-sounding speech from the ContentVoice API. Every voice deserves to be heard.
        </p>
      </div>
      <AuthSample promo={promo} />
    </aside>
  );
}

/** Plays the API's default voice sample, so people can hear ContentVoice before signing in. */
function AuthSample({ promo }: { promo: { slug: string; label: string } | null }) {
  const a = useAudio();
  if (!promo) return null;
  const id = `sample:${promo.slug}`;
  const mine = a.id === id;
  const playing = mine && a.playing;
  const failed = mine && !!a.error;
  return (
    <div style={{ position: "relative", zIndex: 1, display: "flex", flexDirection: "column", gap: 8 }}>
      <div className="card" style={{ padding: 18, display: "flex", alignItems: "center", gap: 14, backdropFilter: "blur(14px)", background: "color-mix(in srgb, var(--surface) 80%, transparent)" }}>
        <button
          type="button"
          className={`gen-circle ${playing ? "" : "is-ready"}`}
          style={{ width: 48, height: 48, flexBasis: 48, margin: 0 }}
          aria-label={playing ? `Pause the ${promo.label} voice sample` : `Play the ${promo.label} voice sample`}
          aria-pressed={playing}
          onClick={() => {
            if (!playing) track("preview_played", { voice: promo.slug, from: "auth" });
            a.toggle(id, `/api/voices/${promo.slug}/sample`);
          }}
        >
          {mine && a.loading ? (
            <svg className="spin" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2.5" strokeDasharray="40 60" strokeLinecap="round" />
            </svg>
          ) : (
            <Icon name={playing ? "pause" : "play"} size={20} />
          )}
        </button>
        <div className={`eq ${playing ? "is-live" : "is-idle"}`} style={{ height: 34, flex: 1 }} aria-hidden="true">
          {Array.from({ length: 30 }, (_, i) => (
            <i key={i} style={{ height: `${Math.round(30 + Math.abs(Math.sin(i * 0.6)) * 70)}%`, background: gradAt(i / 29), ["--i" as string]: String(i) } as React.CSSProperties} />
          ))}
        </div>
      </div>
      <span className="muted" style={{ fontSize: 13 }} aria-live="polite">
        {failed ? "Voice previews aren't switched on yet — sign in to try the studio." : playing ? promo.label : `Hear the API default voice: ${promo.label}`}
      </span>
    </div>
  );
}
