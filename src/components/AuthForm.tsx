"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { track } from "@/lib/track";
import { useAudio } from "./audio";
import { Brand } from "./AppShell";
import { gradAt, Ribbons } from "./brand";
import { Logo } from "./Logo";
import { Icon } from "./Icon";
import { ThemeToggle } from "./theme";

type Mode = "login" | "signup";

function safeNext(n: string | null) {
  return n && n.startsWith("/") && !n.startsWith("//") ? n : "/studio";
}

export function AuthForm({ mode, promo }: { mode: Mode; promo: { slug: string; label: string } | null }) {
  const router = useRouter();
  const sp = useSearchParams();
  const next = safeNext(sp.get("next"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [name, setName] = useState("");
  const [err, setErr] = useState<{ text: string; field?: string; action?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(0);

  const fail = (text: string, field?: string, action?: string) => {
    setErr({ text, field, action });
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

  const submitEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return fail("Enter an email like name@example.com.", "email");
    if (mode === "signup" && password.length < 8) return fail("Use at least 8 characters for your password.", "password");
    if (!password) return fail("Enter your password.", "password");
    setBusy(true);
    const r = await post(mode === "signup" ? "/api/auth/signup" : "/api/auth/login", mode === "signup" ? { email, password, name } : { email, password });
    setBusy(false);
    if (!r.ok) return fail(r.data.error ?? "Something went wrong. Try again.", r.data.field, r.data.action);
    done();
  };

  const strength = password.length === 0 ? 0 : password.length < 8 ? 1 : /[A-Z]/.test(password) && /\d/.test(password) && password.length >= 10 ? 3 : 2;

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

        <div key={shake} className={shake ? "shake" : undefined}>
          <form onSubmit={submitEmail} noValidate style={{ display: "flex", flexDirection: "column", gap: 16 }} className="rise">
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
      <AuthVisual promo={promo} />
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
