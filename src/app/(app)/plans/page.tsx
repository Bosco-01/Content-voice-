import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Ribbons } from "@/components/brand";
import { PricingCards } from "@/components/marketing";
import { PLANS } from "@/lib/plans";
import { currentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Plans" };

export default async function PlansPage() {
  const user = await currentUser();
  if (!user) redirect("/login?next=/plans");
  const plan = PLANS[user.plan];
  const ends = user.planEndsAt?.toLocaleDateString("en-NG", { day: "numeric", month: "long", year: "numeric" });
  return (
    <div className="studio2">
      <section className="studio2-head rise">
        <Ribbons />
        <div className="eyebrow">Plans</div>
        <h1 className="display h1" style={{ marginTop: 6 }}>
          More voices. More minutes. <span className="grad-text">Commercial rights.</span>
        </h1>
        <p className="muted" style={{ marginTop: 8, maxWidth: 520 }}>
          You&apos;re on <b style={{ color: "var(--text)" }}>{plan.name}</b>
          {user.plan !== "FREE" && ends ? `, active until ${ends}` : ""}. Plans don&apos;t renew automatically — we&apos;ll remind you before yours ends.
        </p>
      </section>
      <div className="rise" style={{ ["--d" as string]: 1 } as React.CSSProperties}>
        <PricingCards signedIn currentPlan={user.plan} />
      </div>
    </div>
  );
}
