"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/Icon";
import { useToast } from "@/components/toast";

export type ShopItem = { id: number; name: string; gender: string; style: string; priceMinor: number; currency: string; owned: boolean };

const price = (v: ShopItem) => {
  if (!v.priceMinor) return "Free";
  try {
    return new Intl.NumberFormat("en-NG", { style: "currency", currency: v.currency || "NGN", maximumFractionDigits: 0 }).format(v.priceMinor / 100);
  } catch {
    return `${(v.priceMinor / 100).toLocaleString()} ${v.currency}`;
  }
};
const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : "");

/** Ready-made voices the team recorded with the speaker's consent. Bought once, used in the studio like your own voice. */
export function VoiceShop({ voices }: { voices: ShopItem[] }) {
  const router = useRouter();
  const toast = useToast();
  const [buying, setBuying] = useState<number | null>(null);
  if (!voices.length) return null;

  const buy = async (v: ShopItem) => {
    if (!confirm(`Buy ${v.name} for ${price(v)}?`)) return;
    setBuying(v.id);
    const res = await fetch(`/api/voices/shop/${v.id}`, { method: "POST" });
    const data = await res.json().catch(() => ({}));
    setBuying(null);
    if (!res.ok) return toast(data.error ?? "The purchase didn't go through. Please try again.", "error");
    if (data.url) {
      window.location.href = data.url;
      return;
    }
    toast(`${v.name} is yours. Pick it in the studio.`, "ok", { label: "Open studio", href: `/studio?voice=shop-${v.id}` });
    router.refresh();
  };

  return (
    <section id="voice-shop" className="card rise" style={{ padding: 22, display: "flex", flexDirection: "column", gap: 14, scrollMarginTop: 90 }}>
      <div>
        <h2 style={{ fontSize: 17, fontWeight: 700 }}>Voice shop</h2>
        <p className="muted" style={{ fontSize: 14 }}>
          Ready-made voices, recorded with each speaker's consent. Buy once and use them in the studio.
        </p>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 12 }}>
        {voices.map((v) => (
          <div key={v.id} className="notice" style={{ margin: 0, display: "flex", flexDirection: "column", gap: 10, alignItems: "stretch" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <Icon name="voices" size={18} />
              <b style={{ flex: 1 }}>{v.name}</b>
              <span className={`badge ${v.owned ? "badge-accent" : ""}`}>{v.owned ? "Yours" : price(v)}</span>
            </div>
            <span className="dim" style={{ fontSize: 13 }}>{[cap(v.gender), cap(v.style)].filter(Boolean).join(" · ") || "Cloned voice"}</span>
            {v.owned ? (
              <Link className="btn btn-ghost btn-sm" href={`/studio?voice=shop-${v.id}`} onClick={() => localStorage.setItem("cv-voice", `shop-${v.id}`)}>
                Use in studio
              </Link>
            ) : (
              <button className="btn btn-primary btn-sm" onClick={() => buy(v)} disabled={buying !== null}>
                {buying === v.id ? "Buying…" : `Buy · ${price(v)}`}
              </button>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
