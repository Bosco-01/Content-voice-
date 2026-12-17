import type { Metadata } from "next";
import { Icon } from "@/components/Icon";
import { Footer, MarketingNav, PricingCards } from "@/components/marketing";
import { Reveal } from "@/components/motion";
import { gttsOptions } from "@/lib/catalog";
import { currentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Pricing" };
export const dynamic = "force-dynamic";

const yes = <Icon name="check" size={16} style={{ color: "var(--ok)" }} aria-label="Included" />;

const FAQ = [
  ["What is a token?", "Tokens pay for speech. Each plan sets how many characters of your script one token reads; the studio shows the estimate before you generate."],
  ["Can I use the audio in paid adverts?", "Yes on Creator and Business. Free-plan audio is for personal and non-commercial use."],
  ["Do I need to credit ContentVoice?", "No. Attribution isn't required on any plan."],
  ["Does my plan renew automatically?", "No. Plans run for the period you paid for, and you can change plan at any time from your account."],
  ["What happens when I run out?", "Generation pauses until your tokens top up. You'll see the date, and you can upgrade at any time."],
  ["How do I pay?", "Choose a plan from the Plans page in your account. Payments and receipts are listed in Settings."],
];

export default async function PricingPage() {
  const [user, options] = await Promise.all([currentUser(), gttsOptions()]);
  const languageCount = options.languages.length;
  const accentCount = options.languages.reduce((n, l) => n + l.accents.length, 0);
  const voiceCell = accentCount ? `${accentCount} voices in ${languageCount} languages` : "Voices from the ContentVoice API";
  const ROWS: [string, React.ReactNode, React.ReactNode, React.ReactNode][] = [
    ["Tokens", "Free allowance", "Larger allowance", "Custom"],
    ["Voices", voiceCell, voiceCell, voiceCell],
    ["Voice previews", yes, yes, yes],
    ["Speed control", yes, yes, yes],
    ["Expression styles (preset voices)", yes, yes, yes],
    ["History", "Latest clip, 24 hours", "90 days", "1 year"],
    ["Commercial licence", "—", yes, yes],
    ["Developer API key", yes, yes, yes],
    ["When you run out of tokens", "Paused until they top up", "Paused until they top up", "Agreed with you"],
  ];
  return (
    <>
      <MarketingNav signedIn={!!user} />
      <main className="wrap">
        <section className="section" style={{ textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 16, paddingBottom: 32 }}>
          <div className="eyebrow rise">Pricing</div>
          <h1 className="display hero-h1 rise" style={{ ["--d" as string]: 1, fontSize: "clamp(36px, 5vw, 56px)", maxWidth: 820 } as React.CSSProperties}>
            Pay for the voices you use. Nothing hidden.
          </h1>
          <p className="muted rise" style={{ ["--d" as string]: 2, fontSize: 17, maxWidth: 600 } as React.CSSProperties}>
            Start free every month. Upgrade for more tokens, longer scripts and commercial rights.
          </p>
        </section>
        <div className="rise" style={{ ["--d" as string]: 3 } as React.CSSProperties}>
          <PricingCards signedIn={!!user} currentPlan={user?.plan} />
        </div>

        <section className="section">
          <Reveal className="section-head">
            <div>
              <div className="eyebrow">Compare</div>
              <h2 className="display h2" style={{ marginTop: 8 }}>
                Every feature, side by side
              </h2>
            </div>
          </Reveal>
          <Reveal d={1} className="table-box">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Feature</th>
                  <th scope="col">Free</th>
                  <th scope="col">Creator</th>
                  <th scope="col">Business</th>
                </tr>
              </thead>
              <tbody>
                {ROWS.map(([f, a, b, c]) => (
                  <tr key={f}>
                    <th scope="row">{f}</th>
                    <td>{a}</td>
                    <td>{b}</td>
                    <td>{c}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Reveal>
        </section>

        <section className="section" style={{ paddingTop: 0, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 40, alignItems: "start" }}>
          <Reveal style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div className="eyebrow">Questions</div>
            <h2 className="display h2">Good to know</h2>
            <p className="muted">
              Still unsure? Email{" "}
              <a className="link" href="mailto:hello@maekandex.com">
                hello@maekandex.com
              </a>
              .
            </p>
          </Reveal>
          <Reveal d={1} className="card faq" style={{ padding: "4px 24px" }}>
            {FAQ.map(([q, a], i) => (
              <details key={q} open={i === 0}>
                <summary>
                  {q}
                  <Icon name="plus" size={18} />
                </summary>
                <p>{a}</p>
              </details>
            ))}
          </Reveal>
        </section>
      </main>
      <Footer />
    </>
  );
}
