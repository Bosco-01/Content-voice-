import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { verifyOrder } from "@/lib/payments";
import { PLANS } from "@/lib/plans";
import { currentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Payment" };
export const dynamic = "force-dynamic";

export default async function BillingReturn({ searchParams }: { searchParams: Promise<{ orderReference?: string }> }) {
  const { orderReference } = await searchParams;
  const user = await currentUser();
  let status: "SUCCESSFUL" | "FAILED" | "PENDING" | "NOT_FOUND" = "NOT_FOUND";
  if (orderReference) {
    try {
      status = await verifyOrder(orderReference);
    } catch (e) {
      console.error("[billing:return]", e);
      status = "PENDING";
    }
  }
  const payment = orderReference ? await prisma.payment.findUnique({ where: { orderReference } }) : null;
  const ends = user?.planEndsAt?.toLocaleDateString("en-NG", { day: "numeric", month: "long", year: "numeric" });

  const view = {
    SUCCESSFUL: {
      title: "You're on Creator",
      body: `Payment received${ends ? ` — your plan runs until ${ends}` : ""}. A receipt is on its way to your email.`,
      cta: { href: "/studio", label: "Start creating" },
    },
    PENDING: {
      title: "Confirming your payment…",
      body: "This can take a minute for bank transfers and USSD. Refresh this page shortly — you won't be charged twice.",
      cta: { href: `/billing/return?orderReference=${orderReference ?? ""}`, label: "Check again" },
    },
    FAILED: {
      title: "Payment didn't go through",
      body: "You haven't been charged, and you're still on your current plan. You can try again with a different method.",
      cta: { href: "/pricing", label: "Try again" },
    },
    NOT_FOUND: {
      title: "We couldn't find that payment",
      body: "If money left your account, email hello@maekandex.com with your bank reference and we'll sort it out.",
      cta: { href: "/account", label: "Go to account" },
    },
  }[status];

  return (
    <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 24 }}>
      <div className="card rise" style={{ maxWidth: 460, width: "100%", padding: 32, display: "flex", flexDirection: "column", alignItems: "center", gap: 16, textAlign: "center" }}>
        <div
          style={{
            width: 76,
            height: 76,
            borderRadius: "50%",
            display: "grid",
            placeItems: "center",
            background: status === "SUCCESSFUL" ? "var(--accent)" : status === "FAILED" ? "var(--danger-soft)" : "var(--surface-2)",
            color: status === "SUCCESSFUL" ? "var(--on-accent)" : status === "FAILED" ? "var(--danger)" : "var(--accent-text)",
            boxShadow: status === "SUCCESSFUL" ? "0 20px 50px -20px var(--accent-glow)" : undefined,
          }}
          aria-hidden="true"
        >
          {status === "SUCCESSFUL" ? (
            <svg className="success-tick" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
              <path d="m5 12.5 4.5 4.5L19 7.5" />
            </svg>
          ) : status === "PENDING" ? (
            <div className="loader-bars" style={{ height: 30, gap: 4 }}>
              {Array.from({ length: 5 }, (_, i) => (
                <i key={i} style={{ width: 4, ["--i" as string]: i } as React.CSSProperties} />
              ))}
            </div>
          ) : (
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          )}
        </div>
        <h1 className="display" style={{ fontSize: 28 }}>
          {view.title}
        </h1>
        <p className="muted">{view.body}</p>
        {payment && (
          <p className="dim" style={{ fontSize: 12 }}>
            {PLANS[payment.plan].name} · {payment.period === "ANNUAL" ? "Annual" : "Monthly"} · Ref {payment.orderReference}
          </p>
        )}
        <Link href={view.cta.href} className="btn btn-primary btn-lg btn-block">
          {view.cta.label}
        </Link>
      </div>
    </main>
  );
}
