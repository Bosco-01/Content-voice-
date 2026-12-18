"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { naira, PLANS, startCheckout, type CheckoutPlan, type Period } from "@/lib/plans";
import { track } from "@/lib/track";
import type { VoiceDTO } from "@/lib/voices";
import { Brand } from "./AppShell";
import { useAudio } from "./audio";
import { Icon } from "./Icon";
import { ThemeToggle } from "./theme";
import { useToast } from "./toast";
import { Eq, PlayButton, voiceSubtitle, voiceTitle } from "./voice";
import { Waveform } from "./Waveform";

/**
 * Campaign photo for the hero (brand board: woman in an orange/purple headwrap).
 * Drop the image at public/hero.jpg; until then the ribbons carry the hero on their own.
 */
export function HeroPhoto() {
  const [ok, setOk] = useState(false);
  // Probe first, so a missing file never shows a broken-image icon.
  useEffect(() => {
    const img = new Image();
    img.onload = () => setOk(true);
    img.src = "/hero.jpg";
  }, []);
  if (!ok) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="hero-photo rise" src="/hero.jpg" alt="" />;
}

export function MarketingNav({ signedIn }: { signedIn: boolean }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className={`mk-nav ${scrolled ? "is-scrolled" : ""}`}>
      <Brand />
      <nav className="mk-links" aria-label="Main">
        <Link href="/#voices">Voices</Link>
        <Link href="/#use-cases">Use cases</Link>
        <Link href="/pricing">Pricing</Link>
        <Link href="/licence">Licence</Link>
      </nav>
      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
        <ThemeToggle />
        {signedIn ? (
          <Link href="/studio" className="btn btn-primary btn-sm">
            Open studio
          </Link>
        ) : (
          <>
            <Link href="/login" className="btn btn-quiet btn-sm hide-phone">
              Log in
            </Link>
            <Link href="/signup" className="btn btn-primary btn-sm">
              Start free
            </Link>
          </>
        )}
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="footer">
      <div className="wrap" style={{ display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
        <span>© {new Date().getFullYear()} ContentVoice</span>
        <span style={{ display: "flex", gap: 18 }}>
          <Link href="/pricing">Pricing</Link>
          <Link href="/licence">Licence & terms</Link>
          <a href="mailto:hello@maekandex.com">Help</a>
          <span className="dim">API · coming soon</span>
        </span>
      </div>
    </footer>
  );
}

/**
 * Hero demo (PRD LC-2): plays a real voice sample with no input; the line highlights
 * word by word as it plays (karaoke), and the waveform tracks progress.
 */
export function HeroDemo({ voices }: { voices: VoiceDTO[] }) {
  const featured = useMemo(() => voices.filter((v) => v.available).slice(0, 4), [voices]);
  const [i, setI] = useState(0);
  const v = featured[i];
  const a = useAudio();
  if (!v) return null;
  const id = `demo:${v.slug}`;
  const mine = a.id === id;
  const progress = mine && a.duration ? a.time / a.duration : 0;
  const words = v.sampleLine.split(/\s+/);
  const now = Math.min(words.length - 1, Math.floor(progress * words.length));
  const peaks = demoPeaks(v.slug);

  return (
    <div className="card demo rise" style={{ ["--d" as string]: 3 } as React.CSSProperties}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
        <span className="eyebrow" style={{ color: "var(--muted)" }}>
          Live sample
        </span>
        <div className="chips" role="group" aria-label="Choose a sample voice">
          {featured.map((f, k) => (
            <button
              key={f.slug}
              className={`chip chip-sm ${k === i ? "is-on" : ""}`}
              aria-pressed={k === i}
              onClick={() => {
                setI(k);
                a.play(`demo:${f.slug}`, f.sampleUrl);
                track("hero_demo_played", { voice: f.slug });
              }}
            >
              {voiceTitle(f)}
            </button>
          ))}
        </div>
      </div>
      <p className="demo-line" aria-live="off">
        “
        {words.map((w, k) => (
          <span key={`${v.slug}-${k}`} className={mine && k < now ? "is-said" : mine && k === now && a.playing ? "is-now" : undefined}>
            {w}{" "}
          </span>
        ))}
        ”
      </p>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <PlayButton id={id} src={v.sampleUrl} label={`${voiceTitle(v)} demo`} size="lg" onPlay={() => track("hero_demo_played", { voice: v.slug })} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <Waveform peaks={peaks} progress={progress} playing={mine && a.playing} height={48} bars={56} gradient drawKey={v.slug} onSeek={(f) => a.seek(id, v.sampleUrl, f)} label="Seek in demo" />
        </div>
      </div>
      <div className="muted" style={{ fontSize: 13, display: "flex", justifyContent: "space-between" }}>
        <span>
          {voiceTitle(v)} · {voiceSubtitle(v) || v.language}
        </span>
        {v.demo && <span className="badge">Demo engine</span>}
      </div>
    </div>
  );
}

function demoPeaks(seed: string) {
  let h = 7;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) % 9973;
  return Array.from({ length: 72 }, (_, k) => {
    const v = Math.abs(Math.sin(k * 0.37 + h) * Math.cos(k * 0.11 + h / 7));
    return 0.2 + v * 0.8;
  });
}

/** Sample cards for the landing page: preview only, no selection. */
export function VoiceShowcase({ voices }: { voices: VoiceDTO[] }) {
  const a = useAudio();
  const [expanded, setExpanded] = useState(false);
  const list = expanded ? voices : voices.slice(0, 4);
  return (
    <>
      <div className="grid-3">
        {list.map((v, k) => {
          const live = a.id === `sample:${v.slug}` && a.playing;
          return (
            <div key={v.slug} className="voice rise" style={{ ["--d" as string]: Math.min(k, 8), cursor: "default" } as React.CSSProperties}>
              <div className="voice-head">
                <div>
                  <div className="voice-name">
                    {voiceTitle(v)}
                    {v.premium && (
                      <span className="badge badge-accent">
                        <Icon name="sparkle" size={11} />
                        Pro
                      </span>
                    )}
                  </div>
                  <div className="voice-meta">{voiceSubtitle(v) || v.language || "Voice preset"}</div>
                </div>
                <PlayButton id={`sample:${v.slug}`} src={v.sampleUrl} label={`${voiceTitle(v)} sample`} onPlay={() => track("preview_played", { voice: v.slug, from: "landing" })} />
              </div>
              <Eq live={live} />
              <div className="voice-tags">
                {v.tags.slice(0, 3).map((t) => (
                  <span key={t} className="badge">
                    {t}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      {voices.length > 4 && (
        <div style={{ display: "flex", justifyContent: "center", marginTop: 22 }}>
          <button type="button" className="btn btn-ghost" aria-expanded={expanded} onClick={() => setExpanded((v) => !v)}>
            {expanded ? "Show fewer voices" : `View all voices (${voices.length})`}
          </button>
        </div>
      )}
    </>
  );
}

const check = <Icon name="check" size={16} style={{ color: "var(--ok)" }} />;
const dash = <span className="dim" style={{ width: 16, textAlign: "center" }}>—</span>;

/** Plan cards with a monthly/annual switch. Signed-in users go straight to checkout. */
export function PricingCards({ signedIn, currentPlan, plans }: { signedIn: boolean; currentPlan?: string; plans?: CheckoutPlan[] }) {
  const [period, setPeriod] = useState<Period>("MONTHLY");
  const [busy, setBusy] = useState(false);
  const creator = PLANS.CREATOR;
  const price = creator.priceKobo![period];
  const saving = Math.round((1 - creator.priceKobo!.ANNUAL / (creator.priceKobo!.MONTHLY * 12)) * 100);
  const router = useRouter();
  const toast = useToast();

  const buy = async () => {
    track("upgrade_click", { from: "pricing", period });
    if (!signedIn) {
      window.location.href = `/signup?next=${encodeURIComponent("/plans")}`;
      return;
    }
    // On the signed-in plans page, use the real backend plan when it exists.
    if (plans) {
      const match = plans.find((p) => p.name.toLowerCase() === creator.name.toLowerCase());
      if (!match) {
        toast(`The ${creator.name} plan isn't available on your account yet. Email hello@maekandex.com to upgrade.`, "info");
        return;
      }
      setBusy(true);
      const res = await startCheckout(match);
      if (!res.ok) {
        setBusy(false);
        return toast(res.error, "error");
      }
      if (res.url) {
        window.location.href = res.url;
        return;
      }
      toast(`You're on ${match.name}.`, "ok");
      router.push("/account");
      router.refresh();
      return;
    }
    window.location.href = "/plans";
  };

  // Coming back from sign-up with ?buy=… continues straight to checkout.
  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get("buy");
    if (signedIn && (p === "MONTHLY" || p === "ANNUAL")) {
      setPeriod(p);
      window.history.replaceState(null, "", "/pricing");
    }
  }, [signedIn]);

  const idx = period === "MONTHLY" ? 0 : 1;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24, alignItems: "center" }}>
      <div className="seg" role="group" aria-label="Billing period" style={{ width: 320 }}>
        <span className="seg-thumb" style={{ width: "calc((100% - 8px) / 2)", transform: `translateX(${idx * 100}%)` }} />
        <button aria-pressed={period === "MONTHLY"} onClick={() => setPeriod("MONTHLY")}>
          Monthly
        </button>
        <button aria-pressed={period === "ANNUAL"} onClick={() => setPeriod("ANNUAL")}>
          Annual <span className="badge badge-ok">−{saving}%</span>
        </button>
      </div>
      <div className="grid-3" style={{ width: "100%", alignItems: "stretch" }}>
        <div className="card plan">
          <b>Free</b>
          <div className="price">₦0</div>
          <span className="muted" style={{ fontSize: 14 }}>
            Free tokens every month
          </span>
          <ul className="list">
            <li>{check}Standard voices with previews</li>
            <li>{check}MP3 downloads</li>
            <li>{check}Speed control</li>
            <li>{dash}<span className="dim">Commercial use</span></li>
          </ul>
          <Link href={signedIn ? "/studio" : "/signup"} className="btn btn-ghost btn-block" style={{ marginTop: "auto" }}>
            {currentPlan === "FREE" ? "Your plan" : signedIn ? "Open studio" : "Start free"}
          </Link>
        </div>
        <div className="card plan is-hot">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <b>Creator</b>
            <span className="badge badge-accent">Most popular</span>
          </div>
          <div className="price">
            <span key={period} className="price-swap">
              {naira(price)}
            </span>
            <span className="muted" style={{ fontSize: 15, fontWeight: 500, letterSpacing: 0 }}>
              {" "}
              / {period === "MONTHLY" ? "month" : "year"}
            </span>
          </div>
          <span className="muted" style={{ fontSize: 14 }}>
            More tokens every month · commercial rights
          </span>
          <ul className="list">
            <li>{check}Everything in Free</li>
            <li>{check}Longer scripts per generation</li>
            <li>{check}Expression styles for preset voices</li>
            <li>{check}Developer API key</li>
            <li>{check}Priority generation</li>
          </ul>
          <button className="btn btn-primary btn-block" style={{ marginTop: "auto" }} onClick={buy} disabled={busy}>
            {busy ? "Opening checkout…" : currentPlan === "CREATOR" ? "Change plan" : "Upgrade to Creator"}
          </button>
        </div>
        <div className="card plan">
          <b>Business</b>
          <div className="price">Let&apos;s talk</div>
          <span className="muted" style={{ fontSize: 14 }}>
            For teams, radio stations and schools
          </span>
          <ul className="list">
            <li>{check}Everything in Creator</li>
            <li>{check}Custom token allowance</li>
            <li>{check}Team seats and invoices</li>
            <li>{check}Priority support</li>
          </ul>
          <a href="mailto:hello@maekandex.com?subject=ContentVoice%20Business" className="btn btn-ghost btn-block" style={{ marginTop: "auto" }}>
            Contact sales
          </a>
        </div>
      </div>
      <p className="dim" style={{ fontSize: 13, textAlign: "center" }}>
        {plans
          ? "Prices shown are a guide. Available plans and allowances come from your account."
          : "Prices shown are a guide; the plans page in your account has the current prices and allowances."}
      </p>
    </div>
  );
}
