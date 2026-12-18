"use client";

import { useMemo, useState } from "react";
import type { VoiceDTO } from "@/lib/voices";
import { Icon } from "./Icon";

/** How many voices show before "View all voices". */
const PAGE_SIZE = 4;

export function useVoiceFilter(voices: VoiceDTO[]) {
  const [q, setQState] = useState("");
  const [favOnly, setFavOnlyState] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const setQ = (value: string) => {
    setQState(value);
    setShowAll(false);
  };
  const setFavOnly = (value: boolean) => {
    setFavOnlyState(value);
    setShowAll(false);
  };

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return voices.filter(
      (v) =>
        (!favOnly || v.favourite) &&
        (!needle || [v.name, v.description, v.accent, v.language, ...v.tags].join(" ").toLowerCase().includes(needle)),
    );
  }, [voices, favOnly, q]);

  const visible = showAll ? list : list.slice(0, PAGE_SIZE);
  const hasMore = list.length > visible.length;
  const active = (favOnly ? 1 : 0) + (q ? 1 : 0);
  const reset = () => {
    setQState("");
    setFavOnlyState(false);
    setShowAll(false);
  };
  return { list, visible, hasMore, showAll, setShowAll, pageSize: PAGE_SIZE, q, setQ, favOnly, setFavOnly, active, reset };
}

export type VoiceFilterState = ReturnType<typeof useVoiceFilter>;

/** Search plus a favourite filter button — the only voice filters. */
export function VoiceFilters({ f }: { f: VoiceFilterState }) {
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
      <div style={{ position: "relative", flex: 1, minWidth: 0 }}>
        <Icon name="search" size={18} style={{ position: "absolute", left: 14, top: 16, color: "var(--dim)" }} />
        <label htmlFor="voice-q" className="sr">
          Search voices
        </label>
        <input
          id="voice-q"
          className="input"
          style={{ paddingLeft: 42 }}
          placeholder="Search voices"
          value={f.q}
          onChange={(e) => f.setQ(e.target.value)}
        />
      </div>
      <button
        type="button"
        className={`btn ${f.favOnly ? "btn-primary" : "btn-ghost"} btn-sm`}
        style={{ minHeight: 50, minWidth: 50, padding: "0 14px", flexShrink: 0 }}
        aria-pressed={f.favOnly}
        aria-label={f.favOnly ? "Show all voices" : "Show favourites only"}
        title={f.favOnly ? "Showing favourites — click to show all voices" : "Show favourites only"}
        onClick={() => f.setFavOnly(!f.favOnly)}
      >
        <Icon name={f.favOnly ? "heartFill" : "heart"} size={18} />
        <span className="hide-phone">Favourites</span>
      </button>
    </div>
  );
}

export function ViewAllVoices({ f, label = "View all voices" }: { f: VoiceFilterState; label?: string }) {
  if (!f.hasMore) return null;
  return (
    <div style={{ display: "flex", justifyContent: "center", marginTop: 8 }}>
      <button type="button" className="btn btn-ghost" onClick={() => f.setShowAll(true)}>
        {label} ({f.list.length})
      </button>
    </div>
  );
}
