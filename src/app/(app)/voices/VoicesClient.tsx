"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "@/components/toast";
import { VoiceCard } from "@/components/voice";
import { ViewAllVoices, VoiceFilters, useVoiceFilter } from "@/components/VoiceFilters";
import type { VoiceDTO } from "@/lib/voices";

export function VoicesClient({ voices: initial, shop, myVoice }: { voices: VoiceDTO[]; shop?: React.ReactNode; myVoice?: React.ReactNode }) {
  const [voices, setVoices] = useState(initial);
  const f = useVoiceFilter(voices);
  const router = useRouter();
  const toast = useToast();

  const toggleFav = async (v: VoiceDTO) => {
    const next = !v.favourite;
    setVoices((l) => l.map((x) => (x.slug === v.slug ? { ...x, favourite: next } : x)));
    const res = await fetch(`/api/voices/${v.slug}/favourite`, { method: next ? "POST" : "DELETE" });
    if (!res.ok) {
      setVoices((l) => l.map((x) => (x.slug === v.slug ? { ...x, favourite: !next } : x)));
      toast("Couldn't update favourites. Try again.", "error");
    } else toast(next ? `${v.name} added to favourites` : `${v.name} removed from favourites`, "ok");
  };

  return (
    <div className="editor" style={{ maxWidth: 1200 }}>
      <header className="rise" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <div className="eyebrow">Voice library</div>
        <h1 className="display h1">Hear before you generate</h1>
        <p className="muted">Every voice comes from the ContentVoice API. Tap a card to use it in the studio.</p>
      </header>
      {myVoice}
      {shop}
      <div className="rise" style={{ ["--d" as string]: 1 } as React.CSSProperties}>
        <VoiceFilters f={f} />
      </div>
      <p className="dim num" style={{ fontSize: 13 }} aria-live="polite">
        {f.list.length} {f.list.length === 1 ? "voice" : "voices"}
      </p>
      <div className="voice-grid" role="listbox" aria-label="Voices">
        {f.visible.map((v, i) => (
          <div key={v.slug} className="rise" style={{ ["--d" as string]: Math.min(i, 10) } as React.CSSProperties}>
            <VoiceCard
              v={v}
              onSelect={() => {
                localStorage.setItem("cv-voice", v.slug);
                router.push(`/studio?voice=${v.slug}`);
              }}
              onFavourite={() => toggleFav(v)}
            />
          </div>
        ))}
      </div>
      <ViewAllVoices f={f} />
      {f.list.length === 0 && (
        <div className="card empty-out" style={{ padding: 32 }}>
          <b>{voices.length ? "No voices match your search" : "Voices aren't available right now"}</b>
          {voices.length ? (
            <button className="link" onClick={f.reset}>
              Clear search and favourites
            </button>
          ) : (
            <span className="muted">The voice service didn&apos;t return any options. Please check back shortly.</span>
          )}
        </div>
      )}
    </div>
  );
}
