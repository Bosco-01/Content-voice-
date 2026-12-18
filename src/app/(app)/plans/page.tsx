import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Ribbons } from "@/components/brand";
import { PricingCards } from "@/components/marketing";
import { getPlans } from "@/lib/backend";
import { currentUser } from "@/lib/session";
import { PlansClient } from "./PlansClient";

export const metadata: Metadata = { title: "Plans" };

export default async function PlansPage() {
  const user = await currentUser();
  if (!user) redirect("/login?next=/plans");
  const plans = await getPlans(user.token);
  // When the backend exposes paid plans, show its live cards. Otherwise show the
  // same Free / Creator / Business plan cards as the landing page, wired to any
  // matching backend plan for checkout.
  const hasPaidPlan = plans.some((p) => !p.is_free);
  return (
    <div className="studio2">
      <section className="studio2-head rise">
        <Ribbons />
        <div className="eyebrow">Plans</div>
        <h1 className="display h1" style={{ marginTop: 6 }}>
          More tokens. More words. <span className="grad-text">More voices.</span>
        </h1>
        <p className="muted" style={{ marginTop: 8, maxWidth: 520 }}>
          You&apos;re on <b style={{ color: "var(--text)" }}>{user.planName}</b>. Tokens pay for speech: each plan sets how many characters one token reads.
        </p>
      </section>
      <div className="rise" style={{ ["--d" as string]: 1 } as React.CSSProperties}>
        {hasPaidPlan ? (
          <PlansClient plans={plans} current={user.planName} />
        ) : (
          <PricingCards signedIn currentPlan={user.plan} plans={plans} />
        )}
      </div>
    </div>
  );
}
