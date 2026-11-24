import type { Metadata } from "next";
import { Icon } from "@/components/Icon";
import { Footer, MarketingNav, PricingCards } from "@/components/marketing";
import { Reveal } from "@/components/motion";
import { PLANS } from "@/lib/plans";
import { currentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Pricing" };
export const dynamic = "force-dynamic";

const yes = <Icon name="check" size={16} style={{ color: "var(--ok)" }} aria-label="Included" />;

const ROWS: [string, React.ReactNode, React.ReactNode, React.ReactNode][] = [
  ["Characters a month", PLANS.FREE.allowance.toLocaleString(), PLANS.CREATOR.allowance.toLocaleString(), `${PLANS.BUSINESS.allowance.toLocaleString()}+`],
  ["Voices", "Standard", "Standard + premium", "Standard + premium"],
  ["Voice previews", yes, yes, yes],
  ["Speed control", yes, yes, yes],
  ["Style presets and pause markers", "—", yes, yes],
  ["Downloads", "MP3", "MP3 + WAV", "MP3 + WAV"],
  ["History", "Latest clip, 24 hours", "90 days", "1 year"],
  ["Commercial licence", "—", yes, yes],
  ["Generation", "Standard queue", "Priority", "Priority"],
  ["When you hit the limit", "Paused until reset", "Paused until reset", "Agreed with you"],
];

const FAQ = [
  ["What counts as a character?", "Every letter, space and punctuation mark in your script, including pause markers like [pause]."],
  ["Can I use the audio in paid adverts?", "Yes on Creator and Business. Free-plan audio is for personal and non-commercial use."],
  ["Do I need to credit ContentVoice?", "No. Attribution isn't required on any plan."],
  ["Does my plan renew automatically?", "No. Plans run for the month or year you paid for. We email you 3 days before it ends so you can renew."],
  ["What happens when I run out?", "Generation pauses until your allowance resets on the 1st. You'll see the date, and you can upgrade at any time."],
  ["How do I pay?", "Card, bank transfer or USSD through our payment partner. You get an emailed receipt straight away."],
];

export default async function PricingPage() {
  const user = await currentUser();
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
            Start free every month. Upgrade for premium voices, WAV downloads and commercial rights.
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
