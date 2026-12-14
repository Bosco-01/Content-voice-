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
import { estimateSeconds, STYLES, type StyleId } from "@/lib/plans";
import { SAMPLE_SCRIPTS } from "@/lib/script";
import { track } from "@/lib/track";
import type { VoiceDTO } from "@/lib/voices";

type PlanView = {
  name: string;
  free: boolean;
  gttsWords: number;
  cloneWords: number;
  gttsCharsPerToken: number;
  cloneCharsPerToken: number;
  cloneEnabled: boolean;
  commercial: boolean;
  voiceProfile: string;
  /** Free previews (standard voices): on or off, and the fewest words they need. */
  previews: boolean;
  previewWords: number;
};

type Language = { code: string; name: string; accents: { name: string; tld: string }[] };

/** The backend keeps the latest clip editable for 20 minutes. */
const EDIT_WINDOW_MS = 19 * 60_000;

const DRAFT_KEY = "cv-draft";
const VOICE_KEY = "cv-voice";
/** Speeds for standard voices and for the cloned voice. */
const SPEEDS = {
  gtts: [
    { v: 1, label: "Normal" },
    { v: 0.75, label: "Slow" },
    { v: 1.25, label: "Fast" },
    { v: 1.5, label: "Faster" },
  ],
  clone: [
    { v: 1, label: "Normal" },
    { v: 0.95, label: "Relaxed" },
    { v: 0.75, label: "Slow" },
  ],
};
const countWords = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0);
const langLabel = (g: string, v?: VoiceDTO) => (v?.kind === "clone" ? "Your own voice" : v && v.language === "English" ? `${g} English` : g);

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
  languages,
}: {
  languages: Language[];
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
  const firstVoice = initialVoices.find((v) => v.slug === initialVoice) ?? initialVoices.find((v) => v.available && v.kind === "gtts") ?? initialVoices[0];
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
  const [error, setError] = useState<{ text: string; upgrade?: boolean; setup?: boolean } | null>(null);
  const [sheet, setSheet] = useState(false);
  const [justDone, setJustDone] = useState(false);
  const [langCode, setLangCode] = useState("en");
  const [accentTld, setAccentTld] = useState("");
  const [previewing, setPreviewing] = useState(false);
  const [editable, setEditable] = useState<{ engine: "gtts" | "clone"; until: number } | null>(null);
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
  const locked = useCallback((v: VoiceDTO) => v.kind === "clone" && !v.shopId && !plan.cloneEnabled, [plan.cloneEnabled]);
  const chars = text.trim().length;
  const words = countWords(text);
  const isClone = voice?.kind === "clone";
  const maxWords = isClone ? plan.cloneWords : plan.gttsWords;
  // A guide only: the backend decides the exact charge.
  const cost = chars ? Math.ceil(chars / (isClone ? plan.cloneCharsPerToken : plan.gttsCharsPerToken)) : 0;
  const over = cost > usage.left;
  const tooLong = words > maxWords;
  const speeds = SPEEDS[isClone ? "clone" : "gtts"];
  // Standard voices can read in other languages; the voice card sets the English accent.
  const language = languages.find((l) => l.code === langCode) ?? languages[0];
  const foreign = !isClone && !!language && language.code !== "en";
  const accent = foreign ? (language.accents.find((a) => a.tld === accentTld) ?? language.accents[0]) : null;
  const langPick = foreign && accent ? { language: language.code, tld: accent.tld } : {};
  const shownSpeed = speeds.some((s) => s.v === speed) ? speed : 1;

  // Accent options come from the catalogue: "Nigerian English", "Ghanaian English", "Your own voice"…
  const langOptions = useMemo(() => {
    const seen = new Map<string, string>();
    voices.forEach((v) => {
      const g = groupOf(v);
      if (!seen.has(g)) seen.set(g, langLabel(g, v));
    });
    return [{ value: "Any", label: "Any accent" }, ...[...seen].map(([value, label]) => ({ value, label }))];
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
      toast("Your own voice isn't in your plan yet.", "info", { label: "See plans", href: "/plans" });
      return false;
    }
    if (v.kind === "clone" && !v.available) {
      toast("Record a short sample of your voice first.", "info", { label: "Set up my voice", href: "/voices#my-voice" });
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

  const trySample = () => {
    let s = SAMPLE_SCRIPTS[voice?.language ?? "English"] ?? SAMPLE_SCRIPTS.English;
    s = s.replace(/\s*\[(long\s+)?pause\]\s*/gi, " ");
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
    track("generate_clicked", { voice: voice.slug, chars, speed: shownSpeed, style });
    audio.pause();
    setBusy(true);
    setElapsed(0);
    const started = performance.now();
    const timer = setInterval(() => setElapsed((performance.now() - started) / 1000), 100);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ voice: voice.slug, text, speed: shownSpeed, style: isClone ? style : "natural", ...langPick }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError({ text: data.error ?? "Something went wrong. Please try again.", upgrade: !!data.upgrade, setup: data.action === "voice-profile" });
        track("error_shown", { where: "generate", status: res.status });
        return;
      }
      if (data.clip.inline) {
        // Not stored on the server: play and download it from memory instead.
        const bytes = Uint8Array.from(atob(data.clip.inline.data), (c) => c.charCodeAt(0));
        const url = URL.createObjectURL(new Blob([bytes], { type: data.clip.inline.type }));
        data.clip = { ...data.clip, inline: undefined, streamUrl: url, downloads: data.clip.downloads.map((d: ClipDTO["downloads"][number]) => ({ ...d, url })) };
      }
      setClip(data.clip);
      setEditable({ engine: isClone ? "clone" : "gtts", until: Date.now() + EDIT_WINDOW_MS });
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
  }, [busy, voice, chars, text, shownSpeed, style, isClone, audio, router, langPick.language, langPick.tld]);

  // A free, short listen of a standard voice reading the script; nothing is charged or saved.
  const preview = async () => {
    if (previewing || !voice || isClone) return;
    if (words < plan.previewWords) {
      toast(`Previews need at least ${plan.previewWords} words. Add a little more to your script.`, "info");
      return;
    }
    setError(null);
    setPreviewing(true);
    audio.pause();
    try {
      const res = await fetch("/api/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ voice: voice.slug, text, ...langPick }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError({ text: data.error ?? "The preview didn't work. Please try again." });
        return;
      }
      const secs = res.headers.get("x-preview-seconds");
      const url = URL.createObjectURL(await res.blob());
      audio.play(`preview:${url}`, url);
      toast(`Playing a free preview${secs ? ` (first ${secs} seconds)` : ""}. Generate to get the full clip.`, "info");
      track("preview_played", { voice: voice.slug });
    } catch {
      setError({ text: "You seem to be offline. Check your connection and try again." });
    } finally {
      setPreviewing(false);
    }
  };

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
  const ringPct = Math.min(1, words / Math.max(1, maxWords));
  const canGenerate = !!voice?.available && !tooLong && !locked(voice) && usage.left > 0;
  const genTitle = busy
    ? `Generating… ${elapsed.toFixed(1)}s`
    : usage.left <= 0
      ? `No ${usage.unit ?? "tokens"} left`
      : tooLong
        ? `Up to ${maxWords} words at a time`
        : "Generate audio (Ctrl + Enter)";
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
              {text && (
                <button type="button" className="btn btn-quiet btn-sm" onClick={() => setText("")}>
                  Clear
                </button>
              )}
              {!isClone && plan.previews && (
                <button
                  type="button"
                  className="btn btn-quiet btn-sm"
                  onClick={preview}
                  disabled={previewing || !chars}
                  title={words < plan.previewWords ? `Free previews need at least ${plan.previewWords} words` : "Hear the first few seconds free"}
                >
                  <Icon name="play" size={15} /> {previewing ? "Getting preview…" : "Free preview"}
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
                {words.toLocaleString()} / {maxWords.toLocaleString()} words
                {chars > 0 && (
                  <span className="hide-phone">
                    {" "}
                    · ≈{cost.toLocaleString()} {usage.unit ?? "tokens"} · about {fmtTime(estimateSeconds(chars, shownSpeed))}
                  </span>
                )}
              </span>
            </div>
          </div>
        </div>

        <div className="ctl-row">
          {!isClone && languages.length > 1 && (
            <PillSelect
              icon="globe"
              label="Language"
              value={language?.code ?? "en"}
              options={languages.map((l) => ({ value: l.code, label: l.name }))}
              onChange={(v) => {
                setLangCode(v);
                setAccentTld("");
              }}
            />
          )}
          {foreign && accent ? (
            <PillSelect
              icon="people"
              label="Accent"
              value={accent.tld}
              options={language.accents.map((a) => ({ value: a.tld, label: a.name }))}
              onChange={setAccentTld}
            />
          ) : (
            <PillSelect icon="globe" label="Accent" value={lang} options={langOptions} onChange={(v) => applyFilter(v, gender)} />
          )}
          <PillSelect
            icon="bolt"
            label="Speed"
            value={String(shownSpeed)}
            options={speeds.map((s) => ({ value: String(s.v), label: s.v === 1 ? s.label : `${s.label} · ${s.v}×` }))}
            onChange={(v) => setSpeed(Number(v))}
          />
          {isClone && (
            <PillSelect
              icon="sparkle"
              label="Style"
              value={style}
              options={STYLES.map((s) => ({ value: s.id, label: s.label }))}
              onChange={(v) => setStyle(v as StyleId)}
            />
          )}
          <button type="button" className="pill-select" onClick={() => setSheet(true)} aria-label={`Voice: ${voice?.name ?? "none"}. Change voice`}>
            <span className="pill-ico">
              <Icon name="voices" size={17} />
            </span>
            {voice?.name ?? "Pick a voice"}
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
              {clip.downloads.map((d, i) =>
                i === 0 ? (
                  <a key={d.format} className="icon-btn" href={d.url} download={d.url.startsWith("blob:") ? `contentvoice-${clip.id.slice(0, 8)}.${d.format}` : undefined} title={`Download ${d.format.toUpperCase()}`} aria-label={`Download ${d.format.toUpperCase()}`} onClick={() => track("download_completed", { format: d.format })}>
                    <Icon name="download" size={19} />
                  </a>
                ) : (
                  <a key={d.format} className="btn btn-quiet btn-sm" href={d.url} download={d.url.startsWith("blob:") ? `contentvoice-${clip.id.slice(0, 8)}.${d.format}` : undefined} onClick={() => track("download_completed", { format: d.format })}>
                    {d.format.toUpperCase()}
                  </a>
                ),
              )}
              {editable && Date.now() < editable.until && (
                <a
                  className="btn btn-quiet btn-sm"
                  href={`/studio/edit?engine=${editable.engine}`}
                  target="_blank"
                  rel="noopener"
                  title="Trim and shape this clip in the audio editor"
                  onClick={() => track("editor_opened", { engine: editable.engine })}
                >
                  <Icon name="wand" size={15} /> Edit
                </a>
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
            <span className="badge">{clip.downloads[0]?.format.toUpperCase()}</span>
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
              {error.setup && (
                <Link href="/voices#my-voice" className="link">
                  Set up my voice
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
          <span>{busy ? `Generating… ${elapsed.toFixed(1)}s` : usage.left <= 0 ? `No ${usage.unit ?? "tokens"} left` : tooLong ? `Up to ${maxWords} words at a time` : foreign ? `Generate in ${language.name}` : `Generate with ${voice?.name ?? "voice"}`}</span>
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
        {usage.left.toLocaleString()} {usage.unit ?? "tokens"} left{over && chars ? " — this script may need more" : ""} · You confirm you may use this script.{" "}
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
                    setGender("Any");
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
