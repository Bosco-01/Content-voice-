"use client";

import { useEffect, useRef } from "react";
import type { VoiceDTO } from "@/lib/voices";
import { track } from "@/lib/track";
import { useAudio, useLevelVar } from "./audio";
import { useToast } from "./toast";
import { Icon } from "./Icon";

/** Standard voices with one accent are named "Default" by the API; show their language instead. */
const isDefaultAccent = (v: Pick<VoiceDTO, "kind" | "accent">) => v.kind === "gtts" && v.accent.toLowerCase() === "default";

export function voiceTitle(v: Pick<VoiceDTO, "kind" | "name" | "language" | "accent">) {
  return isDefaultAccent(v) && v.language ? v.language : v.name;
}

export function voiceSubtitle(v: Pick<VoiceDTO, "kind" | "accent" | "language">) {
  if (v.kind !== "gtts") return "";
  return isDefaultAccent(v) ? "Default accent" : v.language;
}

/** Play/pause with a ring that fills with playback progress. */
export function PlayButton({
  id,
  src,
  label,
  size = "md",
  onPlay,
}: {
  id: string;
  src: string;
  label: string;
  size?: "md" | "lg";
  onPlay?: () => void;
}) {
  const a = useAudio();
  const toast = useToast();
  const mine = a.id === id;
  // A sample that can't load (e.g. previews not switched on yet) says so instead of failing silently.
  const failSeq = mine && a.error ? a.errorSeq : 0;
  useEffect(() => {
    if (failSeq) toast(`The ${label} isn't available yet. You can still pick this voice and generate.`, "error");
  }, [failSeq, label, toast]);
  const playing = mine && a.playing;
  const loading = mine && a.loading;
  const progress = mine && a.duration ? a.time / a.duration : 0;
  const px = size === "lg" ? 56 : 42;
  const r = px / 2 + 2;
  const c = 2 * Math.PI * r;
  return (
    <button
      type="button"
      className={`play ${size === "lg" ? "play-lg" : ""} ${playing ? "is-on" : ""}`}
      aria-label={`${playing ? "Pause" : "Play"} ${label}`}
      aria-pressed={playing}
      onClick={(e) => {
        e.stopPropagation();
        if (!playing) onPlay?.();
        a.toggle(id, src);
      }}
    >
      {mine && (playing || progress > 0) && (
        <svg className="play-ring" width={px + 8} height={px + 8} viewBox={`0 0 ${px + 8} ${px + 8}`} aria-hidden="true">
          <circle cx={(px + 8) / 2} cy={(px + 8) / 2} r={r} strokeDasharray={c} strokeDashoffset={c * (1 - progress)} />
        </svg>
      )}
      {loading ? (
        <svg className="spin" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2.5" strokeDasharray="40 60" strokeLinecap="round" />
        </svg>
      ) : (
        <Icon name={playing ? "pause" : "play"} size={size === "lg" ? 22 : 16} />
      )}
    </button>
  );
}

/** 14-bar equaliser. Idle: gentle breathing. Playing: driven by the live frequency bands. */
export function Eq({ live, bars = 22, height = 26 }: { live: boolean; bars?: number; height?: number }) {
  const { bandsRef } = useAudio();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!live) {
      ref.current?.querySelectorAll("i").forEach((el) => ((el as HTMLElement).style.transform = ""));
      return;
    }
    let raf = 0;
    const loop = () => {
      const nodes = ref.current?.querySelectorAll("i");
      const bands = bandsRef.current;
      nodes?.forEach((el, i) => {
        const v = bands[Math.floor((i / bars) * bands.length)] ?? 0;
        (el as HTMLElement).style.transform = `scaleY(${(0.18 + v * 1.25).toFixed(3)})`;
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [live, bars, bandsRef]);
  const shape = [0.35, 0.6, 0.45, 0.8, 0.55, 1, 0.7, 0.5, 0.9, 0.65, 0.4, 0.75, 0.95, 0.6, 0.45, 0.85, 0.5, 0.7, 0.4, 0.6, 0.3, 0.5];
  return (
    <div ref={ref} className={`eq ${live ? "is-live" : "is-idle"}`} style={{ height }} aria-hidden="true">
      {Array.from({ length: bars }, (_, i) => (
        <i key={i} style={{ height: `${Math.round(shape[i % shape.length] * 100)}%`, ["--i" as string]: String(i) } as React.CSSProperties} />
      ))}
    </div>
  );
}

export function VoiceCard({
  v,
  selected,
  locked,
  onSelect,
  onFavourite,
}: {
  v: VoiceDTO;
  selected?: boolean;
  locked?: boolean;
  onSelect?: () => void;
  onFavourite?: () => void;
}) {
  const a = useAudio();
  const live = a.id === `sample:${v.slug}` && a.playing;
  const ref = useRef<HTMLDivElement>(null);
  useLevelVar(ref, live);
  return (
    <div
      ref={ref}
      className={`voice ${selected ? "is-on" : ""} ${locked ? "is-locked" : ""}`}
      role={onSelect ? "option" : undefined}
      aria-selected={onSelect ? !!selected : undefined}
      tabIndex={onSelect ? 0 : undefined}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (onSelect && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onSelect();
        }
      }}
    >
      <div className="voice-head">
        <div style={{ minWidth: 0 }}>
          <div className="voice-name">
            {voiceTitle(v)}
            {v.premium && (
              <span className="badge badge-accent" title="Premium voice">
                {locked ? <Icon name="lock" size={11} /> : <Icon name="sparkle" size={11} />}
                Pro
              </span>
            )}
          </div>
          <div className="voice-meta">
            {v.shopId ? `Voice shop${v.gender ? ` · ${v.gender}` : ""}` : v.kind === "profile" ? "My voice" : voiceSubtitle(v) || "Voice preset"}
          </div>
        </div>
        <div className="voice-actions">
          {v.sampleUrl ? (
            <PlayButton
              id={`sample:${v.slug}`}
              src={v.sampleUrl}
              label={`${voiceTitle(v)} sample`}
              onPlay={() => track("preview_played", { voice: v.slug })}
            />
          ) : (
            <span className="play" aria-hidden="true" style={{ opacity: 0.6 }}>
              <Icon name="mic" size={16} />
            </span>
          )}
        </div>
      </div>
      <Eq live={live} />
      <div className="voice-tags">
        {v.tags.slice(0, 2).map((t) => (
          <span key={t} className="badge">
            {t}
          </span>
        ))}
        {!v.available && <span className="badge">{v.note ?? "Coming soon"}</span>}
        {onFavourite && (
          <button
            type="button"
            className="icon-btn voice-fav"
            style={{ color: v.favourite ? "var(--accent-text)" : undefined }}
            aria-label={v.favourite ? `Remove ${voiceTitle(v)} from favourites` : `Add ${voiceTitle(v)} to favourites`}
            aria-pressed={v.favourite}
            onClick={(e) => {
              e.stopPropagation();
              onFavourite();
            }}
          >
            <span key={String(v.favourite)} className={v.favourite ? "success-tick" : undefined} style={{ display: "grid" }}>
              <Icon name={v.favourite ? "heartFill" : "heart"} size={17} />
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
