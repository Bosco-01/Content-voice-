import type { Metadata } from "next";
import { adminApi, rowsOf } from "@/lib/admin";
import { DataTable, LoadError, PageHead, Section } from "../ui";

export const metadata: Metadata = { title: "Dashboard" };

const nice = (k: string) => k.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

/** The dashboard shape isn't documented: numbers become tiles, lists become tables, nested objects become groups. */
export default async function AdminDashboard() {
  const r = await adminApi<Record<string, unknown>>("/dashboard");
  const d = r.ok && r.data && typeof r.data === "object" ? r.data : {};
  const tiles: [string, unknown][] = [];
  const groups: [string, Record<string, unknown>][] = [];
  const lists: [string, Record<string, unknown>[]][] = [];
  for (const [k, v] of Object.entries(d)) {
    if (Array.isArray(v)) lists.push([k, rowsOf(v)]);
    else if (v && typeof v === "object") groups.push([k, v as Record<string, unknown>]);
    else tiles.push([k, v]);
  }
  return (
    <>
      <PageHead eyebrow="Admin" title="Dashboard" sub="Live figures from the ContentVoice backend." />
      {!r.ok && <LoadError error={r.error} />}
      {tiles.length > 0 && <Tiles items={tiles} />}
      {groups.map(([k, g]) => (
        <Section key={k} title={nice(k)}>
          <Tiles items={Object.entries(g).filter(([, v]) => v === null || typeof v !== "object")} />
        </Section>
      ))}
      {lists.map(([k, rows]) => (
        <Section key={k} title={nice(k)}>
          <DataTable rows={rows} />
        </Section>
      ))}
    </>
  );
}

function Tiles({ items }: { items: [string, unknown][] }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 12 }}>
      {items.map(([k, v]) => (
        <div key={k} className="card" style={{ padding: 18, display: "flex", flexDirection: "column", gap: 6 }}>
          <span className="muted" style={{ fontSize: 13 }}>
            {nice(k)}
          </span>
          <b className="num" style={{ fontSize: 26 }}>
            {typeof v === "number" ? v.toLocaleString() : typeof v === "boolean" ? (v ? "Yes" : "No") : String(v ?? "—")}
          </b>
        </div>
      ))}
    </div>
  );
}
