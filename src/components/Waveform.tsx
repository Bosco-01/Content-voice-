"use client";

import { useEffect, useRef, useState } from "react";
import { gradAt } from "./brand";

function resample(peaks: number[], n: number) {
  if (peaks.length <= n) return peaks;
  const out: number[] = [];
  const step = peaks.length / n;
  for (let i = 0; i < n; i++) {
    let m = 0;
    for (let j = Math.floor(i * step); j < Math.floor((i + 1) * step); j++) m = Math.max(m, peaks[j]);
    out.push(m);
  }
  return out;
}

/**
 * Waveform from the clip's real peaks. Click or drag to seek; arrow keys step 5%.
 * New clips "draw in" bar by bar; a glowing playhead tracks playback.
 */
export function Waveform({
  peaks,
  progress,
  height = 56,
  onSeek,
  drawKey,
  label = "Seek",
  playing,
  bars = 60,
  gradient = false,
}: {
  bars?: number;
  /** Show the whole wave in the brand gradient (unplayed part dimmed), as on the brand board. */
  gradient?: boolean;
  peaks: number[];
  progress: number;
  height?: number;
  onSeek?: (fraction: number) => void;
  drawKey?: string;
  label?: string;
  playing?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [drawing, setDrawing] = useState(true);
  const dragging = useRef(false);

  useEffect(() => {
    setDrawing(true);
    const t = setTimeout(() => setDrawing(false), 1600);
    return () => clearTimeout(t);
  }, [drawKey]);

  const frac = (clientX: number) => {
    const r = ref.current!.getBoundingClientRect();
    return Math.max(0, Math.min(1, (clientX - r.left) / r.width));
  };

  // Resample to a bar count that reads well (thin "barcode" bars look noisy), max-pooling peaks.
  const shown = resample(peaks, bars);
  const played = Math.round(progress * shown.length);
  return (
    <div
      ref={ref}
      className={`wave ${onSeek ? "is-seekable" : ""} ${drawing ? "draw-in" : ""}`}
      style={{ height }}
      role={onSeek ? "slider" : undefined}
      aria-label={onSeek ? label : undefined}
      aria-valuemin={onSeek ? 0 : undefined}
      aria-valuemax={onSeek ? 100 : undefined}
      aria-valuenow={onSeek ? Math.round(progress * 100) : undefined}
      tabIndex={onSeek ? 0 : undefined}
      onKeyDown={(e) => {
        if (!onSeek) return;
        if (e.key === "ArrowRight") onSeek(Math.min(1, progress + 0.05));
        if (e.key === "ArrowLeft") onSeek(Math.max(0, progress - 0.05));
      }}
      onPointerDown={(e) => {
        if (!onSeek) return;
        dragging.current = true;
        (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
        onSeek(frac(e.clientX));
      }}
      onPointerMove={(e) => {
        if (!onSeek) return;
        const f = frac(e.clientX);
        setHover(f);
        if (dragging.current) onSeek(f);
      }}
      onPointerUp={() => (dragging.current = false)}
      onPointerLeave={() => setHover(null)}
    >
      {shown.map((p, i) => (
        <i
          key={i}
          className={i < played ? "is-played" : undefined}
          style={
            {
              height: `${Math.max(8, Math.round(p * 100))}%`,
              ["--i" as string]: String(i),
              background: i < played || gradient ? gradAt(i / Math.max(1, shown.length - 1)) : undefined,
              opacity: gradient && i >= played ? 0.32 : undefined,
            } as React.CSSProperties
          }
        />
      ))}
      {onSeek && hover !== null && <span className="wave-hover" style={{ left: `${hover * 100}%` }} />}
      {(playing || progress > 0) && <span className="wave-head" style={{ left: `${progress * 100}%` }} />}
    </div>
  );
}
