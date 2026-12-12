"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/Icon";
import { useToast } from "@/components/toast";

export type Row = Record<string, unknown>;

/** Calls the backend admin API through /api/admin-api, with a toast on failure. */
export function useAdminCall() {
  const toast = useToast();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const call = async (method: string, path: string, body?: unknown, okText?: string) => {
    setBusy(true);
    try {
      const isForm = body instanceof FormData;
      const res = await fetch(`/api/admin-api${path}`, {
        method,
        headers: body && !isForm ? { "Content-Type": "application/json" } : undefined,
        body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error ?? "That didn't work. Try again.", "error");
        if (data.relogin) router.push("/admin/login");
        return null;
      }
      if (okText) toast(okText, "ok");
      router.refresh();
      return data ?? {};
    } catch {
      toast("You seem to be offline. Check your connection.", "error");
      return null;
    } finally {
      setBusy(false);
    }
  };
  return { call, busy };
}

const label = (k: string) => k.replace(/_minor$/, "").replace(/_/g, " ").replace(/\bid\b/i, "ID").replace(/^./, (c) => c.toUpperCase());

export function fmt(k: string, v: unknown, row?: Row): React.ReactNode {
  if (v === null || v === undefined || v === "") return <span className="dim">—</span>;
  if (typeof v === "boolean") return <span className={`badge ${v ? "badge-accent" : ""}`}>{v ? "Yes" : "No"}</span>;
  if (typeof v === "number") {
    if (/_minor$/.test(k)) {
      const cur = String(row?.currency ?? "USD");
      try {
        return new Intl.NumberFormat("en-NG", { style: "currency", currency: cur }).format(v / 100);
      } catch {
        return `${(v / 100).toLocaleString()} ${cur}`;
      }
    }
    return <span className="num">{v.toLocaleString()}</span>;
  }
  if (typeof v === "string") {
    if (/(_at|date|time)$/.test(k) && !isNaN(Date.parse(v))) {
      return new Date(v).toLocaleString("en-NG", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
    }
    return v.length > 80 ? `${v.slice(0, 80)}…` : v;
  }
  const s = JSON.stringify(v);
  return <code style={{ fontSize: 12 }}>{s.length > 80 ? `${s.slice(0, 80)}…` : s}</code>;
}

/** A table whose columns come from the rows themselves (the backend's shapes aren't documented). */
export function DataTable({
  rows,
  columns,
  hide = [],
  rowHref,
  actions,
  empty = "Nothing here yet.",
}: {
  rows: Row[];
  columns?: string[];
  hide?: string[];
  rowHref?: (r: Row) => string;
  actions?: (r: Row) => React.ReactNode;
  empty?: string;
}) {
  if (!rows.length) return <p className="muted" style={{ fontSize: 14, padding: "8px 0" }}>{empty}</p>;
  const cols =
    columns ??
    Array.from(new Set(rows.flatMap((r) => Object.keys(r))))
      .filter((k) => !hide.includes(k) && !/password|hash|secret|token$/i.test(k))
      .filter((k) => rows.some((r) => r[k] === null || typeof r[k] !== "object"))
      .slice(0, 9);
  return (
    <div className="table-box" style={{ border: 0, overflowX: "auto" }}>
      <table className="table" style={{ minWidth: Math.max(520, cols.length * 130) }}>
        <thead>
          <tr>
            {cols.map((c) => (
              <th key={c} scope="col">
                {label(c)}
              </th>
            ))}
            {actions && <th scope="col" />}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={String(r.id ?? i)}>
              {cols.map((c, j) => (
                <td key={c}>{j === 0 && rowHref ? <Link className="link" href={rowHref(r)}>{fmt(c, r[c], r)}</Link> : fmt(c, r[c], r)}</td>
              ))}
              {actions && <td style={{ whiteSpace: "nowrap", textAlign: "right" }}>{actions(r)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Pager({ base, offset, limit, total, count }: { base: string; offset: number; limit: number; total: number | null; count: number }) {
  const hasNext = total !== null ? offset + limit < total : count === limit;
  if (offset === 0 && !hasNext) return null;
  const sep = base.includes("?") ? "&" : "?";
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "center", justifyContent: "flex-end" }}>
      <span className="dim num" style={{ fontSize: 13 }}>
        {offset + 1}–{offset + count}
        {total !== null ? ` of ${total.toLocaleString()}` : ""}
      </span>
      {offset > 0 && (
        <Link className="btn btn-ghost btn-sm" href={`${base}${sep}offset=${Math.max(0, offset - limit)}`}>
          Previous
        </Link>
      )}
      {hasNext && (
        <Link className="btn btn-ghost btn-sm" href={`${base}${sep}offset=${offset + limit}`}>
          Next
        </Link>
      )}
    </div>
  );
}

export function Section({ title, children, aside }: { title: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section className="card" style={{ padding: 22, display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <h2 style={{ fontSize: 16, fontWeight: 650 }}>{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function PageHead({ eyebrow, title, sub }: { eyebrow: string; title: string; sub?: string }) {
  return (
    <header style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <div className="eyebrow">{eyebrow}</div>
      <h1 className="display h1">{title}</h1>
      {sub && <p className="muted">{sub}</p>}
    </header>
  );
}

export function LoadError({ error }: { error: string }) {
  return (
    <div className="notice notice-danger" role="alert">
      <Icon name="alert" size={18} /> <span>{error}</span>
    </div>
  );
}

/** Small labelled input used across admin forms. */
export function Field({ label: l, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="field" style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
      <span className="label">{l}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

export const grid: React.CSSProperties = { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 12 };
