"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { fmtTime, useAudio } from "@/components/audio";
import { Icon } from "@/components/Icon";
import { useToast } from "@/components/toast";
import { Waveform } from "@/components/Waveform";
import type { ClipDTO } from "@/lib/clips";
import { track } from "@/lib/track";

function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const y = new Date(Date.now() - 86_400_000);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === y.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-NG", { weekday: "long", day: "numeric", month: "long" });
}

export function HistoryClient({ clips: initial, locked, wav, keepDays }: { clips: ClipDTO[]; locked: boolean; wav: boolean; keepDays: number }) {
  const [clips, setClips] = useState(initial);
  const [q, setQ] = useState("");
  const audio = useAudio();
  const toast = useToast();

  const groups = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = clips.filter((c) => !needle || c.text.toLowerCase().includes(needle) || c.voice.name.toLowerCase().includes(needle));
    const map = new Map<string, ClipDTO[]>();
    list.forEach((c) => {
      const k = dayLabel(c.createdAt);
      map.set(k, [...(map.get(k) ?? []), c]);
    });
    return [...map.entries()];
  }, [clips, q]);

  const remove = async (c: ClipDTO) => {
    setClips((l) => l.filter((x) => x.id !== c.id));
    if (audio.id === `clip:${c.id}`) audio.pause();
    const res = await fetch(`/api/clips?id=${c.id}`, { method: "DELETE" });
    if (!res.ok) {
      setClips((l) => [c, ...l].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
      toast("Couldn't delete that clip. Try again.", "error");
    } else toast("Clip deleted", "ok");
  };

  const copy = async (c: ClipDTO) => {
    try {
      await navigator.clipboard.writeText(c.text);
      toast("Script copied", "ok");
    } catch {
      toast("Couldn't copy. Select the text instead.", "error");
    }
  };

  return (
    <div className="editor" style={{ maxWidth: 980 }}>
      <header className="rise" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <div className="eyebrow">History</div>
        <h1 className="display h1">Your audio</h1>
        <p className="muted">
          {locked ? "History is on paid plans. Your latest clip stays for 24 hours." : `Replay or re-download anything from the last ${keepDays} days.`}
        </p>
      </header>

      {locked && (
        <div className="card rise" style={{ ["--d" as string]: 1, padding: 24, display: "flex", gap: 18, alignItems: "center", flexWrap: "wrap" } as React.CSSProperties}>
          <span className="usecase-icon" style={{ margin: 0 }}>
            <Icon name="history" />
          </span>
          <div style={{ flex: 1, minWidth: 220 }}>
            <b>Keep every voiceover</b>
            <p className="muted" style={{ fontSize: 14 }}>
              Creator keeps your audio for 90 days, with WAV downloads and commercial rights.
            </p>
          </div>
          <Link href="/pricing" className="btn btn-primary" onClick={() => track("upgrade_click", { from: "history" })}>
            See plans
          </Link>
        </div>
      )}

      {!locked && clips.length > 3 && (
        <div style={{ position: "relative" }}>
          <Icon name="search" size={18} style={{ position: "absolute", left: 14, top: 16, color: "var(--dim)" }} />
          <label htmlFor="hq" className="sr">
            Search your audio
          </label>
          <input id="hq" className="input" style={{ paddingLeft: 42 }} placeholder="Search scripts or voices" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      )}

      {clips.length === 0 ? (
        <div className="card empty-out" style={{ padding: 36 }}>
          <Icon name="studio" size={28} style={{ color: "var(--accent-text)" }} />
          <b>Nothing here yet</b>
          <span className="muted" style={{ fontSize: 14 }}>
            Audio you generate will show up here.
          </span>
          <Link href="/studio" className="btn btn-primary btn-sm" style={{ marginTop: 8 }}>
            Open the studio
          </Link>
        </div>
      ) : (
        groups.map(([day, list], gi) => (
          <section key={day} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <h2 className="dim" style={{ fontSize: 12, letterSpacing: "0.12em", textTransform: "uppercase", fontWeight: 600 }}>
              {day}
            </h2>
            {list.map((c, i) => {
              const id = `clip:${c.id}`;
              const playing = audio.id === id && audio.playing;
              const progress = audio.id === id && audio.duration ? audio.time / audio.duration : 0;
              return (
                <article key={c.id} className="card rise" style={{ ["--d" as string]: Math.min(gi * 2 + i, 10), padding: 16, display: "flex", flexDirection: "column", gap: 12 } as React.CSSProperties}>
                  <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
                    <button className={`play ${playing ? "is-on" : ""}`} aria-label={playing ? "Pause" : "Play"} onClick={() => audio.toggle(id, c.streamUrl)}>
                      <Icon name={playing ? "pause" : "play"} size={16} />
                    </button>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: 14, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{c.text}</div>
                      <div className="muted num" style={{ fontSize: 12, marginTop: 2 }}>
                        {c.voice.name} · {fmtTime(c.durationMs / 1000)} · {c.chars.toLocaleString()} chars ·{" "}
                        {new Date(c.createdAt).toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit" })}
                      </div>
                    </div>
                    <div className="hide-phone" style={{ display: "flex", gap: 2 }}>
                      <button className="icon-btn" aria-label="Copy script" title="Copy script" onClick={() => copy(c)}>
                        <Icon name="copy" size={18} />
                      </button>
                      {!locked && (
                        <button className="icon-btn" aria-label="Delete clip" title="Delete" onClick={() => remove(c)}>
                          <Icon name="trash" size={18} />
                        </button>
                      )}
                    </div>
                  </div>
                  <Waveform peaks={c.peaks} progress={progress} playing={playing} height={36} drawKey={c.id} onSeek={(f) => audio.seek(id, c.streamUrl, f)} label={`Seek in ${c.voice.name} clip`} />
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <a className="btn btn-ghost btn-sm" href={c.mp3Url} onClick={() => track("download_completed", { format: "mp3", from: "history" })}>
                      <Icon name="download" size={15} /> MP3
                    </a>
                    {wav && (
                      <a className="btn btn-ghost btn-sm" href={c.wavUrl} onClick={() => track("download_completed", { format: "wav", from: "history" })}>
                        <Icon name="download" size={15} /> WAV
                      </a>
                    )}
                    <Link className="btn btn-quiet btn-sm" href={`/studio?voice=${c.voice.slug}`} onClick={() => localStorage.setItem("cv-draft", c.text)}>
                      Reuse script
                    </Link>
                  </div>
                </article>
              );
            })}
          </section>
        ))
      )}
    </div>
  );
}
