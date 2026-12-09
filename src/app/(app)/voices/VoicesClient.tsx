"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "@/components/toast";
import { VoiceCard } from "@/components/voice";
import { VoiceFilters, useVoiceFilter } from "@/components/VoiceFilters";
import type { VoiceDTO } from "@/lib/voices";

export function VoicesClient({ voices: initial, cloneEnabled, myVoice }: { voices: VoiceDTO[]; cloneEnabled: boolean; myVoice: React.ReactNode }) {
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
        <p className="muted">Every accent has a short sample. Tap a card to use it in the studio — or set up your own voice.</p>
      </header>
      {myVoice}
      <div className="rise" style={{ ["--d" as string]: 1 } as React.CSSProperties}>
        <VoiceFilters f={f} />
      </div>
      <p className="dim num" style={{ fontSize: 13 }} aria-live="polite">
        {f.list.length} {f.list.length === 1 ? "voice" : "voices"}
      </p>
      <div className="voice-grid" role="listbox" aria-label="Voices">
        {f.list.map((v, i) => (
          <div key={v.slug} className="rise" style={{ ["--d" as string]: Math.min(i, 10) } as React.CSSProperties}>
            <VoiceCard
              v={v}
              locked={v.kind === "clone" && !cloneEnabled}
              onSelect={() => {
                if (v.kind === "clone" && !v.available) {
                  document.getElementById("my-voice")?.scrollIntoView({ behavior: "smooth" });
                  toast(cloneEnabled ? "Record a short sample of your voice first." : "Your own voice isn't in your plan yet.", "info");
                  return;
                }
                localStorage.setItem("cv-voice", v.slug);
                router.push(`/studio?voice=${v.slug}`);
              }}
              onFavourite={() => toggleFav(v)}
            />
          </div>
        ))}
      </div>
      {f.list.length === 0 && (
        <div className="card empty-out" style={{ padding: 32 }}>
          <b>No voices match those filters</b>
          <button className="link" onClick={f.reset}>
            Clear filters
          </button>
        </div>
      )}
    </div>
  );
}
