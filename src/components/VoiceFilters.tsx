"use client";

import { useMemo, useState } from "react";
import type { VoiceDTO } from "@/lib/voices";
import { Icon } from "./Icon";

/** Groups voices by the API's language name, the voice shop, or the user's own uploads. */
export const groupOf = (v: VoiceDTO) => (v.kind === "preset" ? "Voice shop" : v.kind === "profile" ? "My voice" : v.language || "Other");

export function useVoiceFilter(voices: VoiceDTO[]) {
  const [group, setGroup] = useState("All");
  const [gender, setGender] = useState("Any");
  const [age, setAge] = useState("Any");
  const [tag, setTag] = useState("Any");
  const [q, setQ] = useState("");

  const groups = useMemo(() => {
    const seen: string[] = [];
    voices.forEach((v) => {
      const g = groupOf(v);
      if (!seen.includes(g)) seen.push(g);
    });
    return ["All", "Favourites", ...seen];
  }, [voices]);
  const genders = useMemo(() => Array.from(new Set(voices.map((v) => v.gender).filter(Boolean))), [voices]);
  const ages = useMemo(() => ["Any", ...Array.from(new Set(voices.map((v) => v.ageRange).filter(Boolean)))], [voices]);
  const tags = useMemo(() => ["Any", ...Array.from(new Set(voices.flatMap((v) => v.tags))).sort()], [voices]);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return voices.filter(
      (v) =>
        (group === "All" || (group === "Favourites" ? v.favourite : groupOf(v) === group)) &&
        (gender === "Any" || v.gender === gender) &&
        (age === "Any" || v.ageRange === age) &&
        (tag === "Any" || v.tags.includes(tag)) &&
        (!needle || [v.name, v.description, v.accent, v.language, ...v.tags].join(" ").toLowerCase().includes(needle)),
    );
  }, [voices, group, gender, age, tag, q]);

  const active = (group !== "All" ? 1 : 0) + (gender !== "Any" ? 1 : 0) + (age !== "Any" ? 1 : 0) + (tag !== "Any" ? 1 : 0) + (q ? 1 : 0);
  const reset = () => {
    setGroup("All");
    setGender("Any");
    setAge("Any");
    setTag("Any");
    setQ("");
  };
  return { list, groups, genders, ages, tags, group, setGroup, gender, setGender, age, setAge, tag, setTag, q, setQ, active, reset };
}

export type VoiceFilterState = ReturnType<typeof useVoiceFilter>;

export function VoiceFilters({ f, compact }: { f: VoiceFilterState; compact?: boolean }) {
  const genderOptions = ["Any", ...f.genders];
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {!compact && (
        <div style={{ position: "relative" }}>
          <Icon name="search" size={18} style={{ position: "absolute", left: 14, top: 16, color: "var(--dim)" }} />
          <label htmlFor="voice-q" className="sr">
            Search voices
          </label>
          <input
            id="voice-q"
            className="input"
            style={{ paddingLeft: 42 }}
            placeholder="Search by name, accent or language"
            value={f.q}
            onChange={(e) => f.setQ(e.target.value)}
          />
        </div>
      )}
      <div className="chips chips-scroll" role="group" aria-label="Language">
        {f.groups.map((g) => (
          <button key={g} className={`chip ${f.group === g ? "is-on" : ""}`} aria-pressed={f.group === g} onClick={() => f.setGroup(g)}>
            {g === "Favourites" && <Icon name={f.group === g ? "heartFill" : "heart"} size={14} />}
            {g}
          </button>
        ))}
      </div>
      {!compact && (f.genders.length > 0 || f.ages.length > 1 || f.tags.length > 1) && (
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
          {f.genders.length > 0 && (
            <div className="seg" role="group" aria-label="Gender" style={{ minWidth: 180 * genderOptions.length }}>
              <span
                className="seg-thumb"
                style={{ width: `calc((100% - 8px) / ${genderOptions.length})`, transform: `translateX(${genderOptions.indexOf(f.gender) * 100}%)` }}
              />
              {genderOptions.map((g) => (
                <button key={g} aria-pressed={f.gender === g} onClick={() => f.setGender(g)}>
                  {g === "Any" ? "Any gender" : g}
                </button>
              ))}
            </div>
          )}
          {f.ages.length > 1 && <Select label="Age" value={f.age} options={f.ages} onChange={f.setAge} />}
          {f.tags.length > 1 && <Select label="Style" value={f.tag} options={f.tags} onChange={f.setTag} />}
          {f.active > 0 && (
            <button className="link" style={{ fontSize: 13 }} onClick={f.reset}>
              Clear filters ({f.active})
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function Select({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <label className="chip" style={{ position: "relative", paddingRight: 34 }}>
      <span className="muted">{label}:</span> {value === "Any" ? "Any" : value}
      <Icon name="chevronDown" size={14} style={{ position: "absolute", right: 12 }} />
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer" }}
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
}
