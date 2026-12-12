"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Brand } from "@/components/AppShell";
import { Icon, type IconName } from "@/components/Icon";
import { ThemeToggle } from "@/components/theme";

const NAV: { href: string; label: string; icon: IconName }[] = [
  { href: "/admin", label: "Dashboard", icon: "cubes" },
  { href: "/admin/users", label: "Users", icon: "people" },
  { href: "/admin/plans", label: "Plans", icon: "card" },
  { href: "/admin/payments", label: "Payments", icon: "bolt" },
  { href: "/admin/ledger", label: "Ledger", icon: "book" },
  { href: "/admin/audit", label: "Audit log", icon: "history" },
  { href: "/admin/presets", label: "Voice presets", icon: "mic" },
  { href: "/admin/admins", label: "Admins", icon: "account" },
];

const active = (path: string, href: string) => (href === "/admin" ? path === "/admin" : path.startsWith(href));

export function AdminShell({ children, who, superadmin }: { children: React.ReactNode; who: string; superadmin: boolean }) {
  const path = usePathname();
  const router = useRouter();
  const logout = async () => {
    await fetch("/api/admin-auth/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  };
  const current = NAV.find((n) => active(path, n.href));
  return (
    <div className="shell">
      <aside className="side">
        <Brand href="/admin" />
        <span className="badge badge-accent" style={{ alignSelf: "flex-start", marginTop: -4 }}>
          Admin
        </span>
        <nav className="nav" aria-label="Admin">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} aria-current={active(path, n.href) ? "page" : undefined}>
              <Icon name={n.icon} size={19} />
              {n.label}
            </Link>
          ))}
        </nav>
        <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: 12 }}>
          <Link href="/studio" className="btn btn-ghost btn-sm">
            <Icon name="studio" size={16} /> Open the app
          </Link>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span className="dim" style={{ fontSize: 12, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={who}>
              {who}
              {superadmin ? " · super" : ""}
            </span>
            <button className="icon-btn" aria-label="Sign out of admin" title="Sign out of admin" onClick={logout}>
              <Icon name="logout" size={18} />
            </button>
          </div>
        </div>
      </aside>
      <div className="main">
        <header className="topbar">
          <div className="show-tablet">
            <Brand href="/admin" size={20} />
          </div>
          <div className="hide-tablet dim" style={{ fontSize: 13 }}>
            Admin · {current?.label}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <ThemeToggle />
          </div>
        </header>
        <div className="editor" style={{ maxWidth: 1240 }}>
          {children}
        </div>
      </div>
      <nav className="tabbar" aria-label="Admin">
        {NAV.slice(0, 5).map((n) => (
          <Link key={n.href} href={n.href} aria-current={active(path, n.href) ? "page" : undefined}>
            <Icon name={n.icon} size={21} />
            {n.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
