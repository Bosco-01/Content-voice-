"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BrandMark, Icon, type IconName } from "./Icon";
import { ThemeToggle } from "./theme";
import { UsageMeter, type UsageView } from "./UsageMeter";

const NAV: { href: string; label: string; icon: IconName }[] = [
  { href: "/studio", label: "Studio", icon: "studio" },
  { href: "/voices", label: "Voices", icon: "voices" },
  { href: "/history", label: "History", icon: "history" },
  { href: "/account", label: "Account", icon: "account" },
];

export function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="brand" aria-label="ContentVoice home">
      <BrandMark />
      <span>
        Content<b>Voice</b>
      </span>
    </Link>
  );
}

export function AppShell({
  children,
  usage,
  planName,
  who,
}: {
  children: React.ReactNode;
  usage: UsageView;
  planName: string;
  who: string;
}) {
  const path = usePathname();
  const router = useRouter();
  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  };
  return (
    <div className="shell">
      <aside className="side">
        <Brand href="/studio" />
        <nav className="nav" aria-label="App">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} aria-current={path.startsWith(n.href) ? "page" : undefined}>
              <Icon name={n.icon} size={19} />
              {n.label}
              {n.href === "/history" && planName === "Free" && (
                <span className="badge" style={{ marginLeft: "auto" }}>
                  Pro
                </span>
              )}
            </Link>
          ))}
        </nav>
        <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: 12 }}>
          <UsageMeter usage={usage} plan={planName} />
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span className="dim" style={{ fontSize: 12, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={who}>
              {who}
            </span>
            <ThemeToggle />
            <button className="icon-btn" aria-label="Log out" title="Log out" onClick={logout}>
              <Icon name="logout" size={18} />
            </button>
          </div>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <Brand href="/studio" />
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <UsageMeter usage={usage} plan={planName} compact />
            <ThemeToggle />
          </div>
        </header>
        {children}
      </div>

      <nav className="tabbar" aria-label="App">
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} aria-current={path.startsWith(n.href) ? "page" : undefined}>
            <Icon name={n.icon} size={21} />
            {n.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
