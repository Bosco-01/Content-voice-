"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fmtTime, useAudio } from "@/components/audio";
import { Ribbons } from "@/components/brand";
import { Icon, type IconName } from "@/components/Icon";
import { Sheet } from "@/components/Sheet";
import { useToast } from "@/components/toast";
import type { UsageView } from "@/components/UsageMeter";
import { VoiceCard } from "@/components/voice";
import { groupOf, useVoiceFilter, VoiceFilters } from "@/components/VoiceFilters";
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
const SPEEDS = [
  { v: 0.75, label: "Slow" },
  { v: 0.9, label: "Relaxed" },
  { v: 1, label: "Normal" },
  { v: 1.1, label: "Brisk" },
  { v: 1.25, label: "Fast" },
];
const langLabel = (g: string, v?: VoiceDTO) => (v && v.language === "English" ? `${g} English` : g);

/** A pill-shaped dropdown backed by a real <select> (keyboard + screen-reader friendly). */
function PillSelect({
  icon,
  label,
  value,
  options,
  onChange,
}: {
  icon: IconName;
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
}) {
  const shown = options.find((o) => o.value === value)?.label ?? value;
  return (
    <label className="pill-select">
      <span className="pill-ico">
        <Icon name={icon} size={17} />
      </span>
      <span className="sr">{label}: </span>
      {shown}
      <Icon name="chevronDown" size={15} className="chev" />
      <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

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
  const firstVoice = initialVoices.find((v) => v.slug === initialVoice) ?? initialVoices.find((v) => v.available && !v.premium) ?? initialVoices[0];
  const [voiceSlug, setVoiceSlug] = useState<string>(firstVoice?.slug);
  const [lang, setLang] = useState<string>(initialVoice && firstVoice ? groupOf(firstVoice) : "Any");
  const [gender, setGender] = useState("Any");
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

  // Restore the draft (kept across sign-up / log-in, as the PRD asks) and the last voice.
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
  const locked = useCallback((v: VoiceDTO) => v.premium && !plan.premiumVoices, [plan.premiumVoices]);
  const chars = text.trim().length;
  const over = chars > usage.left;
  const tooLong = chars > MAX_SCRIPT;
  const anyDemo = voices.some((v) => v.demo);

  // Language options come from the catalogue: "Nigerian English", "Yorùbá", "French"…
  const langOptions = useMemo(() => {
    const seen = new Map<string, string>();
    voices.forEach((v) => {
      const g = groupOf(v);
      if (!seen.has(g)) seen.set(g, langLabel(g, v));
    });
    return [{ value: "Any", label: "Any language" }, ...[...seen].map(([value, label]) => ({ value, label }))];
  }, [voices]);

  const matching = useMemo(
    () => voices.filter((v) => (lang === "Any" || groupOf(v) === lang) && (gender === "Any" || v.gender === gender)),
    [voices, lang, gender],
  );

  // Changing language or gender picks the best matching voice automatically.
  const applyFilter = (nextLang: string, nextGender: string) => {
    setLang(nextLang);
    setGender(nextGender);
    const cand = voices.filter((v) => (nextLang === "Any" || groupOf(v) === nextLang) && (nextGender === "Any" || v.gender === nextGender));
    if (voice && cand.some((v) => v.slug === voice.slug)) return;
    const best = cand.find((v) => v.available && !locked(v)) ?? cand[0];
    if (best) {
      setVoiceSlug(best.slug);
      localStorage.setItem(VOICE_KEY, best.slug);
    }
  };

  const selectVoice = (v: VoiceDTO) => {
    if (locked(v)) {
      toast(`${v.name} is a premium voice. Play the sample, then upgrade to use it.`, "info", { label: "See plans", href: "/plans" });
      return false;
    }
    setVoiceSlug(v.slug);
    localStorage.setItem(VOICE_KEY, v.slug);
    track("voice_selected", { voice: v.slug });
    return true;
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

  const insertPause = () => {
    const el = ta.current;
    const mark = " [pause] ";
    if (!el) return setText((t) => t + mark);
    const { selectionStart: s, selectionEnd: e } = el;
    setText(text.slice(0, s) + mark + text.slice(e));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(s + mark.length, s + mark.length);
    });
  };

  const trySample = () => {
    let s = SAMPLE_SCRIPTS[voice?.language ?? "English"] ?? SAMPLE_SCRIPTS.English;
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
  const fill = busy ? Math.min(0.94, 1 - Math.exp(-elapsed / expectSecs)) : 0;
  const ringPct = Math.min(1, chars / Math.max(1, Math.min(usage.left, MAX_SCRIPT) || 1));
  const canGenerate = !!voice?.available && !tooLong && !locked(voice);
  const genTitle = busy ? `Generating… ${elapsed.toFixed(1)}s` : over && chars ? "Not enough characters left" : "Generate audio (Ctrl + Enter)";
  const rail = matching.slice(0, 8);

  const genButton = (
    <button
      className={`gen-circle ${!busy && chars > 0 && canGenerate ? "is-ready" : ""}`}
      onClick={generate}
      disabled={!busy && !canGenerate}
      aria-label={genTitle}
      title={genTitle}
      aria-busy={busy}
    >
      {busy && (
        <svg className="gen-ring" width="74" height="74" viewBox="0 0 74 74" aria-hidden="true">
          <circle cx="37" cy="37" r="34" stroke="var(--line-2)" />
          <circle cx="37" cy="37" r="34" stroke="var(--accent)" strokeDasharray={213.6} strokeDashoffset={213.6 * (1 - fill)} style={{ transition: "stroke-dashoffset 300ms linear" }} />
        </svg>
      )}
      {busy ? (
        <span className="num" style={{ fontWeight: 700, fontSize: 13 }}>
          {elapsed.toFixed(0)}s
        </span>
      ) : justDone ? (
        <svg className="success-tick" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
          <path d="m5 12.5 4.5 4.5L19 7.5" />
        </svg>
      ) : (
        <Icon name="play" size={26} />
      )}
    </button>
  );

  return (
    <div className="studio2">
      {/* ───────── Header with flowing ribbons ───────── */}
      <section className="studio2-head rise">
        <Ribbons />
        <h1 className="display h1">Create lifelike speech</h1>
        <p className="muted" style={{ marginTop: 6, maxWidth: 460 }}>
          Paste your script, choose a voice and generate audio.
        </p>
        {anyDemo && (
          <div className="notice" style={{ marginTop: 14, maxWidth: 560 }}>
            <Icon name="info" size={18} />
            <span>Demo voice engine is on: audio follows your script&apos;s rhythm but isn&apos;t real speech yet. Real voices switch on when the voice keys are added.</span>
          </div>
        )}
      </section>

      {/* ───────── Composer ───────── */}
      <section className="card composer rise" style={{ ["--d" as string]: 1 } as React.CSSProperties}>
        <div className="script">
          <label htmlFor="script" className="sr">
            Your script
          </label>
          <textarea
            id="script"
            ref={ta}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Every voice deserves to be heard. Paste your script here — an advert, an announcement, a lesson…"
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
                onClick={() => (plan.pauses ? insertPause() : toast("Pause markers are on paid plans.", "info", { label: "See plans", href: "/plans" }))}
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
                <circle cx="11" cy="11" r="8" stroke="var(--line-2)" />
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

        <div className="ctl-row">
          <PillSelect icon="globe" label="Language" value={lang} options={langOptions} onChange={(v) => applyFilter(v, gender)} />
          <PillSelect
            icon="account"
            label="Gender"
            value={gender}
            options={[
              { value: "Any", label: "Any gender" },
              { value: "Female", label: "Female" },
              { value: "Male", label: "Male" },
            ]}
            onChange={(v) => applyFilter(lang, v)}
          />
          <PillSelect
            icon="bolt"
            label="Speed"
            value={String(speed)}
            options={SPEEDS.map((s) => ({ value: String(s.v), label: `${s.label} · ${s.v}×` }))}
            onChange={(v) => setSpeed(Number(v))}
          />
          <PillSelect
            icon="sparkle"
            label="Style"
            value={style}
            options={STYLES.map((s) => ({ value: s.id, label: s.paid && !plan.styles ? `${s.label} (Pro)` : s.label }))}
            onChange={(v) => {
              const s = STYLES.find((x) => x.id === v)!;
              if (s.paid && !plan.styles) {
                toast("Style presets are on paid plans.", "info", { label: "See plans", href: "/plans" });
                return;
              }
              setStyle(s.id);
            }}
          />
          <button type="button" className="pill-select" onClick={() => setSheet(true)} aria-label={`Voice: ${voice?.name ?? "none"}. Change voice`}>
            <span className="pill-ico">
              <Icon name="voices" size={17} />
            </span>
            {voice?.name ?? "Pick a voice"}
            {voice?.premium && <span className="badge badge-accent">Pro</span>}
            <Icon name="chevronDown" size={15} className="chev" />
          </button>
          {genButton}
        </div>

        {/* Player bar */}
        <div className="player-bar">
          {clip ? (
            <>
              <button className={`play ${clipPlaying ? "is-on" : ""}`} aria-label={clipPlaying ? "Pause result" : "Play result"} onClick={() => audio.toggle(clipId, clip.streamUrl)}>
                <Icon name={clipPlaying ? "pause" : "play"} size={16} />
              </button>
              <Waveform
                peaks={clip.peaks}
                progress={clipProgress}
                playing={clipPlaying}
                drawKey={clip.id}
                height={36}
                bars={72}
                gradient
                onSeek={(f) => audio.seek(clipId, clip.streamUrl, f)}
                label="Seek in your audio"
              />
              <span className="player-time num">
                {fmtTime(audio.id === clipId ? audio.time : 0)} / {fmtTime(clip.durationMs / 1000)}
              </span>
              <a className="icon-btn" href={clip.mp3Url} title="Download MP3" aria-label="Download MP3" onClick={() => track("download_completed", { format: "mp3" })}>
                <Icon name="download" size={19} />
              </a>
              {plan.wav ? (
                <a className="btn btn-quiet btn-sm" href={clip.wavUrl} onClick={() => track("download_completed", { format: "wav" })}>
                  WAV
                </a>
              ) : (
                <Link className="btn btn-quiet btn-sm hide-phone" href="/plans" title="WAV downloads are on paid plans" onClick={() => track("upgrade_click", { from: "wav" })}>
                  <Icon name="lock" size={14} /> WAV
                </Link>
              )}
            </>
          ) : (
            <>
              <span className="play" aria-hidden="true" style={{ opacity: 0.5 }}>
                <Icon name="play" size={16} />
              </span>
              <span className="player-empty">Your audio will appear here — pick a voice and press the citron button.</span>
            </>
          )}
        </div>
        {clip && (
          <div className="player-meta">
            <span>
              {clip.voice.name} · {clip.text.slice(0, 60)}
              {clip.text.length > 60 ? "…" : ""}
            </span>
            {clip.engine === "mock" && <span className="badge">Demo engine</span>}
          </div>
        )}

        {notices.map((n) => (
          <div key={n} className="notice">
            <Icon name="info" size={18} /> <span>{n}</span>
          </div>
        ))}
        {error && (
          <div className="notice notice-danger" role="alert">
            <Icon name="alert" size={18} />
            <span style={{ flex: 1 }}>
              {error.text}{" "}
              {error.upgrade && (
                <Link href="/plans" className="link" onClick={() => track("upgrade_click", { from: "limit" })}>
                  Upgrade
                </Link>
              )}
            </span>
          </div>
        )}
      </section>

      {/* Phone: Generate stays within thumb reach. */}
      <div className="gen-dock2">
        <button className={`btn btn-primary btn-block gen-btn ${busy ? "is-busy" : ""}`} onClick={generate} disabled={(!busy && !canGenerate) || undefined} aria-busy={busy}>
          {busy && <span className="gen-fill" style={{ transform: `scaleX(${fill})` }} />}
          <span>{busy ? `Generating… ${elapsed.toFixed(1)}s` : over && chars ? "Not enough characters left" : `Generate with ${voice?.name ?? "voice"}`}</span>
        </button>
      </div>

      {/* ───────── Voices for this language / gender ───────── */}
      <section className="rise" style={{ ["--d" as string]: 2, display: "flex", flexDirection: "column", gap: 14 } as React.CSSProperties}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <h2 style={{ fontSize: 16, fontWeight: 600 }}>
            {lang === "Any" ? "Voices for you" : `${langLabel(lang, matching[0])} voices`}
            <span className="dim" style={{ fontWeight: 400 }}>
              {" "}
              · {matching.length}
            </span>
          </h2>
          <button type="button" className="btn btn-quiet btn-sm" onClick={() => setSheet(true)}>
            <Icon name="filter" size={16} /> Browse all {voices.length}
          </button>
        </div>
        <div className="voice-grid voice-rail" role="listbox" aria-label="Voices">
          {rail.map((v) => (
            <VoiceCard key={v.slug} v={v} selected={v.slug === voiceSlug} locked={locked(v)} onSelect={() => selectVoice(v)} onFavourite={() => toggleFav(v)} />
          ))}
          {rail.length === 0 && (
            <div className="card empty-out" style={{ padding: 24, gridColumn: "1 / -1" }}>
              <b>No voices for that combination yet</b>
              <button className="link" onClick={() => applyFilter("Any", "Any")}>
                Show all voices
              </button>
            </div>
          )}
        </div>
      </section>

      <p className="dim" style={{ fontSize: 12, lineHeight: 1.6 }}>
        {usage.left.toLocaleString()} characters left this month · You confirm you may use this script.{" "}
        {plan.commercial ? "Commercial use included." : "Free-plan audio is for non-commercial use."}{" "}
        <Link href="/licence" className="link" style={{ fontSize: 12 }}>
          Licence
        </Link>
        <span className="hide-tablet">
          {" "}
          · <span className="kbd">Ctrl</span> <span className="kbd">Enter</span> generates
        </span>
      </p>

      <Sheet open={sheet} onClose={() => setSheet(false)} title="Choose a voice">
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
                  if (selectVoice(v)) {
                    setLang(groupOf(v));
                    setGender(v.gender);
                    setSheet(false);
                  }
                }}
                onFavourite={() => toggleFav(v)}
              />
            ))}
            {filter.list.length === 0 && (
              <div className="card empty-out" style={{ padding: 24, gridColumn: "1 / -1" }}>
                <b>No voices match those filters</b>
                <button className="link" onClick={filter.reset}>
                  Clear filters
                </button>
              </div>
            )}
          </div>
        </div>
      </Sheet>
    </div>
  );
}
