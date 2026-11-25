"use client";

import { useId } from "react";

/** Brand gradient stops (logo wave): citron → orange → coral → magenta → violet. */
const STOPS: [number, [number, number, number]][] = [
  [0, [217, 243, 106]],
  [0.32, [255, 154, 77]],
  [0.48, [255, 112, 94]],
  [0.72, [217, 70, 196]],
  [1, [139, 92, 246]],
];

/** Colour at position t (0..1) along the brand gradient — used to paint waveform bars. */
export function gradAt(t: number) {
  const x = Math.max(0, Math.min(1, t));
  for (let i = 1; i < STOPS.length; i++) {
    const [p1, c1] = STOPS[i];
    const [p0, c0] = STOPS[i - 1];
    if (x <= p1) {
      const k = (x - p0) / (p1 - p0);
      const c = c0.map((v, j) => Math.round(v + (c1[j] - v) * k));
      return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
    }
  }
  return "rgb(139, 92, 246)";
}

function GradDefs({ id }: { id: string }) {
  return (
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#D9F36A" />
        <stop offset="0.32" stopColor="#FF9A4D" />
        <stop offset="0.5" stopColor="#FF705E" />
        <stop offset="0.74" stopColor="#D946C4" />
        <stop offset="1" stopColor="#8B5CF6" />
      </linearGradient>
    </defs>
  );
}

/** The logo mark: one ribbon-like sine wave in the brand gradient. */
export function WaveMark({ size = 34, mono = false }: { size?: number; mono?: boolean }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg width={size * 1.5} height={size} viewBox="0 0 72 48" aria-hidden="true" focusable="false" className="wave-mark">
      <GradDefs id={id} />
      <path
        d="M4 30 C 12 30, 14 10, 22 10 S 32 40, 40 40 S 50 12, 58 12 S 66 26, 68 26"
        fill="none"
        stroke={mono ? "currentColor" : `url(#${id})`}
        strokeWidth="7.5"
        strokeLinecap="round"
      />
      <path
        d="M8 34 C 15 34, 17 16, 24 16 S 33 44, 41 44 S 51 18, 58 18"
        fill="none"
        stroke={mono ? "currentColor" : `url(#${id})`}
        strokeOpacity="0.38"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Flowing gradient ribbons — the brand board's signature visual. Several translucent
 * sine bands drift and undulate on a loop (pure CSS + SVG, no JS).
 */
export function Ribbons({ className = "", intensity = 1 }: { className?: string; intensity?: number }) {
  const id = useId().replace(/:/g, "");
  const bands = [
    { d: "M-100 260 C 150 120, 350 380, 600 230 S 1000 60, 1300 210", w: 46, o: 0.85, dur: 14, delay: 0 },
    { d: "M-100 300 C 180 170, 380 420, 640 270 S 1010 110, 1300 250", w: 22, o: 0.6, dur: 18, delay: -4 },
    { d: "M-100 220 C 120 90, 320 330, 580 200 S 980 40, 1300 180", w: 10, o: 0.75, dur: 11, delay: -2 },
    { d: "M-100 340 C 200 220, 420 460, 660 310 S 1040 150, 1300 290", w: 64, o: 0.28, dur: 22, delay: -8 },
    { d: "M-100 190 C 140 60, 300 300, 560 170 S 960 20, 1300 150", w: 3, o: 0.9, dur: 9, delay: -1 },
  ];
  return (
    <div className={`ribbons ${className}`} aria-hidden="true" style={{ ["--ri" as string]: String(intensity) } as React.CSSProperties}>
      <svg viewBox="0 0 1200 480" preserveAspectRatio="xMidYMid slice">
        <GradDefs id={id} />
        <filter id={`${id}-blur`}>
          <feGaussianBlur stdDeviation="18" />
        </filter>
        <g filter={`url(#${id}-blur)`} opacity="0.55">
          {bands.slice(0, 2).map((b, i) => (
            <path key={`g${i}`} className="ribbon" d={b.d} stroke={`url(#${id})`} strokeWidth={b.w * 1.6} style={{ animationDuration: `${b.dur}s`, animationDelay: `${b.delay}s` }} />
          ))}
        </g>
        {bands.map((b, i) => (
          <path
            key={i}
            className="ribbon"
            d={b.d}
            stroke={`url(#${id})`}
            strokeWidth={b.w}
            strokeOpacity={b.o}
            style={{ animationDuration: `${b.dur}s`, animationDelay: `${b.delay}s` }}
          />
        ))}
      </svg>
    </div>
  );
}
