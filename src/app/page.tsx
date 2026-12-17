import Link from "next/link";
import { Icon, type IconName } from "@/components/Icon";
import { Ribbons } from "@/components/brand";
import { Footer, HeroDemo, HeroPhoto, MarketingNav, PricingCards, VoiceShowcase } from "@/components/marketing";
import { Reveal, Words } from "@/components/motion";
import { PLANS } from "@/lib/plans";
import { currentUser } from "@/lib/session";
import { listVoices } from "@/lib/voices";

export const dynamic = "force-dynamic";

const USES: { icon: IconName; title: string; body: string }[] = [
  { icon: "video", title: "Video voiceovers", body: "YouTube, Reels and TikTok in a voice your audience trusts." },
  { icon: "megaphone", title: "Adverts", body: "Local-accent radio and social spots that land." },
  { icon: "bell", title: "Announcements", body: "Church, school and event notices in minutes." },
  { icon: "book", title: "Lessons & articles", body: "Turn written content into listenable audio." },
  { icon: "phone", title: "IVR prompts", body: "Phone menus and system messages, locally voiced." },
];

export default async function Landing() {
  const [user, voices] = await Promise.all([currentUser(), listVoices()]);
  const languages = Array.from(new Set(voices.map((v) => (v.language === "English" ? v.accent : v.language)).filter(Boolean)));
  const languageCount = new Set(voices.map((v) => v.language).filter(Boolean)).size;
  const accentCount = voices.length;
  const FEATURES: { icon: IconName; title: string; body: string }[] = [
    {
      icon: "globe",
      title: "African & Global Accents",
      body: languageCount
        ? `${accentCount} voices across ${languageCount} languages, matching the ContentVoice API.`
        : "Languages and accents are loaded live from the ContentVoice API.",
    },
    { icon: "bolt", title: "Expressive Technology", body: "Speed control, plus expression styles for preset voices." },
    { icon: "cubes", title: "Expandable Ecosystem", body: "Voice presets from the voice shop, and a developer API key for your apps." },
    { icon: "people", title: "For Everyone", body: "Creators, churches, schools, radio and teams." },
  ];

  return (
    <>
      <MarketingNav signedIn={!!user} />
      <main>
        <div className="wrap" style={{ position: "relative", isolation: "isolate" }}>
          <span className="hero-glow" aria-hidden="true" />
          <section className="hero">
            <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
              <span className="tagline-pill rise">Every voice deserves to be heard.</span>
              <h1 className="display hero-h1">
                <Words text="Turn text into" />
                <span className="citron">
                  <Words text="powerful" offset={3} />
                </span>
                <Words text="speech." offset={4} />
              </h1>
              <p className="muted rise" style={{ ["--d" as string]: 4, fontSize: 18, maxWidth: 520 } as React.CSSProperties}>
                Create, customise and integrate natural-sounding voices.{" "}
                {accentCount ? `${accentCount} voices across ${languageCount} languages` : "Voices loaded live from the ContentVoice API"} — in seconds.
              </p>
              <div className="rise" style={{ ["--d" as string]: 5, display: "flex", gap: 12, flexWrap: "wrap" } as React.CSSProperties}>
                <Link href={user ? "/studio" : "/signup"} className="btn btn-primary btn-lg">
                  {user ? "Open the studio" : "Get Started"} <Icon name="arrowRight" size={18} />
                </Link>
                <Link href="#voices" className="btn btn-ghost btn-lg">
                  Listen to voices
                </Link>
              </div>
              <div className="dim rise" style={{ ["--d" as string]: 6, fontSize: 13 } as React.CSSProperties}>
                {PLANS.FREE.allowance.toLocaleString()} free characters every month · A Maekandex product
              </div>
            </div>
            <div className="hero-art rise" style={{ ["--d" as string]: 2 } as React.CSSProperties}>
              <Ribbons />
              <HeroPhoto />
              <HeroDemo voices={voices} />
            </div>
          </section>
          <div className="features" style={{ paddingBottom: "clamp(32px, 5vw, 56px)" }}>
            {FEATURES.map((f, i) => (
              <Reveal key={f.title} d={i} className="card feature">
                <Icon name={f.icon} size={26} />
                <div>
                  <b style={{ display: "block" }}>{f.title}</b>
                  <span className="muted" style={{ fontSize: 13 }}>
                    {f.body}
                  </span>
                </div>
              </Reveal>
            ))}
          </div>
        </div>

        {/* Languages strip */}
        <div className="marquee-mask" aria-hidden="true" style={{ borderTop: "1px solid var(--line)", borderBottom: "1px solid var(--line)", padding: "16px 0" }}>
          <div className="marquee">
            {[...languages, ...languages, ...languages, ...languages].map((l, i) => (
              <span key={i} className="display" style={{ fontSize: 22, color: i % 2 ? "var(--dim)" : "var(--text)", whiteSpace: "nowrap", padding: "0 18px" }}>
                {l} <span className="accent">•</span>
              </span>
            ))}
          </div>
        </div>

        <section id="use-cases" className="section">
          <div className="wrap">
            <Reveal className="section-head">
              <div>
                <div className="eyebrow">Made for real work</div>
                <h2 className="display h2" style={{ marginTop: 8 }}>
                  What will you make today?
                </h2>
              </div>
            </Reveal>
            <div className="grid-5">
              {USES.map((u, i) => (
                <Reveal key={u.title} d={i} className="card usecase">
                  <span className="usecase-icon">
                    <Icon name={u.icon} />
                  </span>
                  <b>{u.title}</b>
                  <span className="muted" style={{ fontSize: 13 }}>
                    {u.body}
                  </span>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section id="voices" className="section" style={{ paddingTop: 0 }}>
          <div className="wrap">
            <Reveal className="section-head">
              <div>
                <div className="eyebrow">Voice library</div>
                <h2 className="display h2" style={{ marginTop: 8 }}>
                  Hear before you generate
                </h2>
                <p className="muted" style={{ marginTop: 8 }}>
                  Every voice has a short sample. Play any of them — no sign-up needed.
                </p>
              </div>
              <span className="dim num">{voices.length} voices</span>
            </Reveal>
            <VoiceShowcase voices={voices} />
          </div>
        </section>

        <section className="section" style={{ paddingTop: 0 }}>
          <div className="wrap">
            <Reveal className="section-head">
              <div>
                <div className="eyebrow">How it works</div>
                <h2 className="display h2" style={{ marginTop: 8 }}>
                  Three steps to audio you can use
                </h2>
              </div>
            </Reveal>
            <div className="grid-3">
              {[
                ["Write or paste", "Type your script, or tap “Try sample text” to see how it works."],
                ["Pick a voice", "Preview each voice first. Adjust the speed to fit."],
                ["Listen and download", "Play it on the page, then download the audio file."],
              ].map(([t, b], i) => (
                <Reveal key={t} d={i} className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 12 }}>
                  <span className="step-n">{i + 1}</span>
                  <b style={{ fontSize: 17 }}>{t}</b>
                  <span className="muted" style={{ fontSize: 14 }}>
                    {b}
                  </span>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section id="pricing" className="section" style={{ paddingTop: 0 }}>
          <div className="wrap">
            <Reveal className="section-head" style={{ justifyContent: "center", textAlign: "center" }}>
              <div>
                <div className="eyebrow">Pricing</div>
                <h2 className="display h2" style={{ marginTop: 8 }}>
                  Start free. Upgrade when you need more.
                </h2>
              </div>
            </Reveal>
            <Reveal d={1}>
              <PricingCards signedIn={!!user} currentPlan={user?.plan} />
            </Reveal>
          </div>
        </section>

        <section className="section" style={{ paddingTop: 0 }}>
          <div className="wrap">
            <Reveal className="card" style={{ padding: "clamp(24px, 4vw, 40px)", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 32 }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <div className="eyebrow">Licence, in plain words</div>
                <h2 className="display" style={{ fontSize: 28 }}>
                  Use your audio with confidence.
                </h2>
                <Link href="/licence" className="link">
                  Read the full licence →
                </Link>
              </div>
              <ul className="list" style={{ fontSize: 15 }}>
                <li>
                  <Icon name="check" size={18} style={{ color: "var(--ok)" }} />
                  Free plan: personal and non-commercial use. No credit needed.
                </li>
                <li>
                  <Icon name="check" size={18} style={{ color: "var(--ok)" }} />
                  Creator and Business: commercial use in adverts, videos, IVR and products.
                </li>
                <li>
                  <Icon name="check" size={18} style={{ color: "var(--ok)" }} />
                  You own your scripts. We delete audio after your plan&apos;s keep period.
                </li>
              </ul>
            </Reveal>
          </div>
        </section>

        <section className="section" style={{ paddingTop: 0 }}>
          <div className="wrap">
            <Reveal className="card" style={{ padding: "clamp(28px, 5vw, 56px)", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 18, overflow: "hidden", position: "relative" }}>
              <h2 className="display h2">Your first voiceover is a minute away.</h2>
              <p className="muted">No card. Pick a voice, paste a script, press Generate.</p>
              <Link href={user ? "/studio" : "/signup"} className="btn btn-primary btn-lg">
                {user ? "Open the studio" : "Create a free account"}
              </Link>
            </Reveal>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
