import type { Metadata } from "next";
import { Footer, MarketingNav } from "@/components/marketing";
import { currentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Licence & terms" };

/** Plain-language licence (PRD PP-2). Needs legal review before launch. */
export default async function LicencePage() {
  const user = await currentUser();
  const sections: [string, string[]][] = [
    [
      "What you can do with your audio",
      [
        "Free plan: personal and non-commercial use — school projects, personal videos, community notices.",
        "Creator and Business: commercial use too — adverts, monetised videos, IVR prompts, apps and products.",
        "You don't need to credit ContentVoice on any plan.",
      ],
    ],
    [
      "What you can't do",
      [
        "Pretend the audio is a real, named person speaking, or use it to deceive or defraud.",
        "Create hateful, harassing or illegal content, or content that breaks someone else's rights.",
        "Resell the voices themselves (for example, as a text-to-speech service).",
      ],
    ],
    [
      "Your scripts and audio",
      [
        "You own your scripts. By generating, you confirm you have the right to use them.",
        "Free plan audio is kept for 24 hours; Creator for 90 days; Business for a year. After that we delete it.",
        "We keep a log of generations (who, when, how many characters) to run allowances and prevent abuse.",
      ],
    ],
    [
      "Payments",
      [
        "Plans run for the month or year you pay for and don't renew automatically.",
        "Cancelling stops reminders; you keep access until the end of the period.",
      ],
    ],
  ];
  return (
    <>
      <MarketingNav signedIn={!!user} />
      <main className="wrap" style={{ maxWidth: 820 }}>
        <section className="section" style={{ display: "flex", flexDirection: "column", gap: 28 }}>
          <div className="rise">
            <div className="eyebrow">Licence & terms</div>
            <h1 className="display hero-h1" style={{ fontSize: "clamp(34px, 5vw, 52px)", marginTop: 10 }}>
              The rules, in plain words
            </h1>
          </div>
          {sections.map(([title, items], i) => (
            <section key={title} className="card rise" style={{ ["--d" as string]: i + 1, padding: 24, display: "flex", flexDirection: "column", gap: 12 } as React.CSSProperties}>
              <h2 style={{ fontSize: 18, fontWeight: 650 }}>{title}</h2>
              <ul className="list" style={{ fontSize: 15, listStyle: "disc", paddingLeft: 20, display: "block" }}>
                {items.map((t) => (
                  <li key={t} style={{ display: "list-item", marginBottom: 8 }}>
                    {t}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </section>
      </main>
      <Footer />
    </>
  );
}
