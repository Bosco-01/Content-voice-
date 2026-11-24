"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fmtTime, useAudio } from "@/components/audio";
import { Icon } from "@/components/Icon";
import { Orb } from "@/components/Orb";
import { Sheet } from "@/components/Sheet";
import { useToast } from "@/components/toast";
import type { UsageView } from "@/components/UsageMeter";
import { VoiceCard } from "@/components/voice";
import { VoiceFilters, useVoiceFilter } from "@/components/VoiceFilters";
import { Waveform } from "@/components/Waveform";
import type { ClipDTO } from "@/lib/clips";
import { estimateSeconds, MAX_SCRIPT, STYLES, type StyleId } from "@/lib/plans";
import { SAMPLE_SCRIPTS } from "@/lib/script";
import { track } from "@/lib/track";
import type { VoiceDTO } from "@/lib/voices";

type PlanView = {
  id: string;
  name: string;
  premiumVoices: boolean;
  styles: boolean;
  pauses: boolean;
  wav: boolean;
  commercial: boolean;
};

const DRAFT_KEY = "cv-draft";
const VOICE_KEY = "cv-voice";

export function StudioClient({
  voices: initialVoices,
  initialUsage,
  initialClip,
  initialVoice,
  plan,
}: {
  voices: VoiceDTO[];
  initialUsage: UsageView;
  initialClip: ClipDTO | null;
  initialVoice: string | null;
  plan: PlanView;
}) {
  const router = useRouter();
  const toast = useToast();
  const audio = useAudio();
  const [voices, setVoices] = useState(initialVoices);
  const [text, setText] = useState("");
  const [voiceSlug, setVoiceSlug] = useState<string>(initialVoice ?? initialVoices.find((v) => v.available && !v.premium)?.slug ?? initialVoices[0]?.slug);
  const [speed, setSpeed] = useState(1);
  const [style, setStyle] = useState<StyleId>("natural");
  const [usage, setUsage] = useState(initialUsage);
  const [clip, setClip] = useState<ClipDTO | null>(initialClip);
  const [busy, setBusy] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [notices, setNotices] = useState<string[]>([]);
  const [error, setError] = useState<{ text: string; upgrade?: boolean } | null>(null);
  const [sheet, setSheet] = useState(false);
  const [justDone, setJustDone] = useState(false);
  const ta = useRef<HTMLTextAreaElement>(null);
  const filter = useVoiceFilter(voices);

  // Restore the draft (kept across sign-up / log-in, as the PRD asks) and last voice.
  useEffect(() => {
    const d = localStorage.getItem(DRAFT_KEY);
    if (d) setText(d);
    const v = localStorage.getItem(VOICE_KEY);
    if (!initialVoice && v && initialVoices.some((x) => x.slug === v)) setVoiceSlug(v);
  }, [initialVoice, initialVoices]);
  useEffect(() => {
    const t = setTimeout(() => localStorage.setItem(DRAFT_KEY, text), 250);
    return () => clearTimeout(t);
  }, [text]);

  const voice = voices.find((v) => v.slug === voiceSlug) ?? voices[0];
  const chars = text.trim().length;
  const over = chars > usage.left;
  const tooLong = chars > MAX_SCRIPT;
  const locked = (v: VoiceDTO) => v.premium && !plan.premiumVoices;
  const anyDemo = voices.some((v) => v.demo);

  const selectVoice = (v: VoiceDTO) => {
    if (locked(v)) {
      toast(`${v.name} is a premium voice. Play the sample, then upgrade to use it.`, "info", { label: "See plans", href: "/pricing" });
      return;
    }
    setVoiceSlug(v.slug);
    localStorage.setItem(VOICE_KEY, v.slug);
    track("voice_selected", { voice: v.slug });
  };

  const toggleFav = async (v: VoiceDTO) => {
    const next = !v.favourite;
    setVoices((list) => list.map((x) => (x.slug === v.slug ? { ...x, favourite: next } : x)));
    const res = await fetch(`/api/voices/${v.slug}/favourite`, { method: next ? "POST" : "DELETE" });
    if (!res.ok) {
      setVoices((list) => list.map((x) => (x.slug === v.slug ? { ...x, favourite: !next } : x)));
      toast("Couldn't update favourites. Try again.", "error");
    }
  };

  const insertPause = (long = false) => {
    const el = ta.current;
    const mark = long ? " [long pause] " : " [pause] ";
    if (!el) return setText((t) => t + mark);
    const { selectionStart: s, selectionEnd: e } = el;
    const next = text.slice(0, s) + mark + text.slice(e);
    setText(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(s + mark.length, s + mark.length);
    });
  };

  const trySample = () => {
    const lang = voice?.language ?? "English";
    let s = SAMPLE_SCRIPTS[lang] ?? SAMPLE_SCRIPTS.English;
    if (!plan.pauses) s = s.replace(/\s*\[pause\]\s*/g, " ");
    setText(s);
    ta.current?.focus();
  };

  const generate = useCallback(async () => {
    if (busy || !voice) return;
    setError(null);
    setNotices([]);
    if (!chars) {
      setError({ text: "Type or paste a script first, or tap “Try sample text”." });
      ta.current?.focus();
      return;
    }
    track("generate_clicked", { voice: voice.slug, chars, speed, style });
    audio.pause();
    setBusy(true);
    setElapsed(0);
    const started = performance.now();
    const timer = setInterval(() => setElapsed((performance.now() - started) / 1000), 100);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ voice: voice.slug, text, speed, style }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError({ text: data.error ?? "Something went wrong. Please try again.", upgrade: !!data.upgrade });
        track("error_shown", { where: "generate", status: res.status });
        return;
      }
      setClip(data.clip);
      setUsage(data.usage);
      setNotices(data.notices ?? []);
      setJustDone(true);
      setTimeout(() => setJustDone(false), 2200);
      audio.play(`clip:${data.clip.id}`, data.clip.streamUrl);
      router.refresh();
    } catch {
      setError({ text: "You seem to be offline. Check your connection and try again." });
      track("error_shown", { where: "generate", status: 0 });
    } finally {
      clearInterval(timer);
      setBusy(false);
    }
  }, [busy, voice, chars, text, speed, style, audio, router]);

  // Keyboard: Ctrl/Cmd+Enter generates; Space plays/pauses the result when not typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        generate();
      }
      const tag = (e.target as HTMLElement)?.tagName;
      if (e.key === " " && clip && !["TEXTAREA", "INPUT", "BUTTON", "SELECT"].includes(tag) && !(e.target as HTMLElement).isContentEditable) {
        e.preventDefault();
        audio.toggle(`clip:${clip.id}`, clip.streamUrl);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [generate, clip, audio]);

  const clipId = clip ? `clip:${clip.id}` : "";
  const clipPlaying = !!clip && audio.id === clipId && audio.playing;
  const clipProgress = clip && audio.id === clipId && audio.duration ? audio.time / audio.duration : 0;
  const expectSecs = 1.2 + chars / 450;
  const fill = busy ? Math.min(0.92, 1 - Math.exp(-elapsed / expectSecs)) : 0;

  const shown = useMemo(() => filter.list.slice(0, 9), [filter.list]);
  const ringPct = Math.min(1, chars / Math.max(1, Math.min(usage.left, MAX_SCRIPT) || 1));

  return (
    <div className="studio">
      {/* ───────── Editor ───────── */}
      <section className="editor">
        <header className="rise" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div className="eyebrow">New voiceover</div>
          <h1 className="display h1">What should we say?</h1>
          {anyDemo && (
            <div className="notice" style={{ marginTop: 4 }}>
              <Icon name="info" size={18} />
              <span>
                Demo voice engine is on: audio follows your script&apos;s rhythm but isn&apos;t real speech yet. Real voices switch on when the voice keys are added.
              </span>
            </div>
          )}
        </header>

        <div className="card script rise" style={{ ["--d" as string]: 1 } as React.CSSProperties}>
          <label htmlFor="script" className="sr">
            Your script
          </label>
          <textarea
            id="script"
            ref={ta}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Paste your script here — an advert, an announcement, a lesson…"
            spellCheck
          />
          <div className="script-bar">
            <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
              <button type="button" className="btn btn-quiet btn-sm" onClick={trySample}>
                <Icon name="wand" size={16} /> Try sample text
              </button>
              <button
                type="button"
                className="btn btn-quiet btn-sm"
                onClick={() => (plan.pauses ? insertPause() : toast("Pause markers are on paid plans.", "info", { label: "See plans", href: "/pricing" }))}
                title={plan.pauses ? "Insert a short pause at the cursor" : "Paid plans"}
              >
                <Icon name={plan.pauses ? "pauseMark" : "lock"} size={16} /> Add pause
              </button>
              {text && (
                <button type="button" className="btn btn-quiet btn-sm" onClick={() => setText("")}>
                  Clear
                </button>
              )}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }} className="num">
              <svg className="count-ring" width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
                <circle cx="11" cy="11" r="8" stroke="var(--line)" />
                <circle
                  cx="11"
                  cy="11"
                  r="8"
                  stroke={over || tooLong ? "var(--danger)" : "var(--accent)"}
                  strokeDasharray={50.27}
                  strokeDashoffset={50.27 * (1 - ringPct)}
                  strokeLinecap="round"
                  style={{ transition: "stroke-dashoffset 300ms var(--ease-out), stroke 200ms" }}
                />
              </svg>
              <span style={{ fontSize: 13, color: over || tooLong ? "var(--danger)" : "var(--muted)" }}>
                {chars.toLocaleString()} / {MAX_SCRIPT.toLocaleString()}
                {chars > 0 && <span className="hide-phone"> · about {fmtTime(estimateSeconds(chars, speed))}</span>}
              </span>
            </div>
          </div>
        </div>

        <div className="rise" style={{ ["--d" as string]: 2, display: "flex", flexDirection: "column", gap: 14 } as React.CSSProperties}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
            <h2 style={{ fontSize: 15, fontWeight: 600 }}>Choose a voice</h2>
            <button type="button" className="btn btn-quiet btn-sm" onClick={() => setSheet(true)}>
              <Icon name="filter" size={16} /> All {voices.length} voices
            </button>
          </div>
          <VoiceFilters f={filter} compact />
          <div className="voice-grid voice-rail" role="listbox" aria-label="Voices">
            {shown.map((v) => (
              <VoiceCard key={v.slug} v={v} selected={v.slug === voiceSlug} locked={locked(v)} onSelect={() => selectVoice(v)} onFavourite={() => toggleFav(v)} />
            ))}
            {shown.length === 0 && <EmptyVoices onReset={filter.reset} />}
          </div>
        </div>
      </section>

      {/* ───────── Output ───────── */}
      <aside className="out" aria-label="Output">
        <div className="eyebrow hide-tablet">Output</div>
        <div className="hide-phone">
          <Orb
            name={voice?.name ?? "—"}
            meta={voice ? `${voice.language === "English" ? voice.accent + " English" : voice.language} · ${voice.gender}` : ""}
            live={clipPlaying}
            busy={busy}
          />
        </div>

        {clip ? (
          <div className="card" style={{ padding: 16, display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <button
                className={`play play-lg ${clipPlaying ? "is-on" : ""}`}
                aria-label={clipPlaying ? "Pause result" : "Play result"}
                onClick={() => audio.toggle(clipId, clip.streamUrl)}
              >
                {justDone && !clipPlaying ? (
                  <svg className="success-tick" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                    <path d="m5 12.5 4.5 4.5L19 7.5" />
                  </svg>
                ) : (
                  <Icon name={clipPlaying ? "pause" : "play"} size={22} />
                )}
              </button>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontWeight: 600, fontSize: 14, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {clip.voice.name} · {clip.text.slice(0, 40)}
                  {clip.text.length > 40 ? "…" : ""}
                </div>
                <div className="muted num" style={{ fontSize: 12 }}>
                  {fmtTime(audio.id === clipId ? audio.time : 0)} / {fmtTime(clip.durationMs / 1000)}
                  {clip.engine === "mock" && <span className="badge" style={{ marginLeft: 8 }}>Demo engine</span>}
                </div>
              </div>
            </div>
            <Waveform
              peaks={clip.peaks}
              progress={clipProgress}
              playing={clipPlaying}
              drawKey={clip.id}
              onSeek={(f) => audio.seek(clipId, clip.streamUrl, f)}
              label="Seek in your audio"
            />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <a className="btn btn-ghost btn-sm" href={clip.mp3Url} onClick={() => track("download_completed", { format: "mp3" })}>
                <Icon name="download" size={16} /> MP3
              </a>
              {plan.wav ? (
                <a className="btn btn-ghost btn-sm" href={clip.wavUrl} onClick={() => track("download_completed", { format: "wav" })}>
                  <Icon name="download" size={16} /> WAV
                </a>
              ) : (
                <Link className="btn btn-ghost btn-sm" href="/pricing" onClick={() => track("upgrade_click", { from: "wav" })} title="WAV downloads are on paid plans">
                  <Icon name="lock" size={15} /> WAV · Pro
                </Link>
              )}
            </div>
          </div>
        ) : (
          <div className="card empty-out" style={{ padding: 20 }}>
            <Icon name="studio" size={26} style={{ color: "var(--accent-text)" }} />
            <b>Your audio will appear here</b>
            <span className="muted" style={{ fontSize: 13 }}>
              Pick a voice, add a script, then tap Generate.
            </span>
          </div>
        )}

        {notices.map((n) => (
          <div key={n} className="notice">
            <Icon name="info" size={18} /> <span>{n}</span>
          </div>
        ))}

        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div className="kv">
            <label htmlFor="speed">Speed</label>
            <b className="num">{speed.toFixed(2).replace(/0$/, "")}×</b>
          </div>
          <input
            id="speed"
            className="range"
            type="range"
            min={0.75}
            max={1.25}
            step={0.05}
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
            style={{ ["--p" as string]: `${((speed - 0.75) / 0.5) * 100}%` } as React.CSSProperties}
          />
          <div className="dim" style={{ display: "flex", justifyContent: "space-between", fontSize: 11 }}>
            <span>Slower</span>
            <button type="button" className="link" style={{ fontSize: 11 }} onClick={() => setSpeed(1)}>
              Reset
            </button>
            <span>Faster</span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div className="kv">
            <span>Style</span>
            {!plan.styles && (
              <Link href="/pricing" className="badge badge-accent">
                <Icon name="lock" size={11} /> Pro
              </Link>
            )}
          </div>
          <div className="seg" role="group" aria-label="Style">
            <span
              className="seg-thumb"
              style={{ width: `calc((100% - 8px) / ${STYLES.length})`, transform: `translateX(${STYLES.findIndex((s) => s.id === style) * 100}%)` }}
            />
            {STYLES.map((s) => (
              <button key={s.id} aria-pressed={style === s.id} disabled={s.paid && !plan.styles} onClick={() => setStyle(s.id)} title={s.paid && !plan.styles ? "Paid plans" : undefined}>
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="gen-dock" style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: 10 }}>
          {error && (
            <div className="notice notice-danger" role="alert">
              <Icon name="alert" size={18} />
              <span style={{ flex: 1 }}>
                {error.text}{" "}
                {error.upgrade && (
                  <Link href="/pricing" className="link" onClick={() => track("upgrade_click", { from: "limit" })}>
                    Upgrade
                  </Link>
                )}
              </span>
            </div>
          )}
          <button
            className={`btn btn-primary btn-block gen-btn ${busy ? "is-busy" : ""}`}
            onClick={generate}
            disabled={(!busy && (tooLong || !voice?.available)) || undefined}
            aria-busy={busy}
          >
            {busy && <span className="gen-fill" style={{ transform: `scaleX(${fill})` }} />}
            <span>{busy ? `Generating… ${elapsed.toFixed(1)}s` : over && chars ? "Not enough characters left" : "Generate audio"}</span>
          </button>
          <div className="dim" style={{ fontSize: 12, textAlign: "center", lineHeight: 1.5 }}>
            {chars > 0 ? `Uses ${chars.toLocaleString()} of ${usage.left.toLocaleString()} characters left` : `${usage.left.toLocaleString()} characters left this month`}
            <span className="hide-tablet">
              {" "}
              · <span className="kbd">Ctrl</span> <span className="kbd">Enter</span>
            </span>
            <br />
            You confirm you may use this script.{" "}
            {plan.commercial ? "Commercial use included." : "Free-plan audio is for non-commercial use."}{" "}
            <Link href="/licence" className="link" style={{ fontSize: 12 }}>
              Licence
            </Link>
          </div>
        </div>
      </aside>

      <Sheet open={sheet} onClose={() => setSheet(false)} title="All voices">
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <VoiceFilters f={filter} />
          <div className="voice-grid">
            {filter.list.map((v) => (
              <VoiceCard
                key={v.slug}
                v={v}
                selected={v.slug === voiceSlug}
                locked={locked(v)}
                onSelect={() => {
                  selectVoice(v);
                  if (!locked(v)) setSheet(false);
                }}
                onFavourite={() => toggleFav(v)}
              />
            ))}
            {filter.list.length === 0 && <EmptyVoices onReset={filter.reset} />}
          </div>
        </div>
      </Sheet>
    </div>
  );
}

function EmptyVoices({ onReset }: { onReset: () => void }) {
  return (
    <div className="card empty-out" style={{ padding: 24, gridColumn: "1 / -1" }}>
      <b>No voices match those filters</b>
      <button className="link" onClick={onReset}>
        Clear filters
      </button>
    </div>
  );
}
