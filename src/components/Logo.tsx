"use client";

import { useEffect, useId, useMemo, useRef } from "react";
import { LOGO_H, LOGO_STOPS, LOGO_W, ribbonPath } from "@/lib/logo";
import { useAudio } from "./audio";

type MarkProps = {
  /** Rendered height in px (width follows the logo's 120:46 ratio). */
  size?: number;
  /** Ripple the ribbon like a sound wave (on by default). */
  animated?: boolean;
  /** Draw the ribbon in from left to right when it first appears. */
  intro?: boolean;
  /** Ripple harder and faster while any audio in the app is playing. */
  reactive?: boolean;
  /** Single colour (currentColor) for places a gradient can't go. */
  mono?: boolean;
  className?: string;
};

const PAD = 2;
const VB = `${-PAD} ${-PAD} ${LOGO_W + PAD * 2} ${LOGO_H + PAD * 2}`;

/**
 * The ContentVoice ribbon (official logo, redrawn as a vector).
 * Motion (JS-driven, so it works the same in every browser and after client navigation):
 *  - a travelling ripple that morphs the ribbon's own curves, like a sound wave
 *  - a glossy shine that sweeps across every few seconds
 *  - an optional left-to-right draw-in
 *  - a "surge" (bigger, faster ripple) while any audio in the app is playing
 */
export function LogoMark({ size = 28, animated = true, intro = false, reactive = false, mono = false, className = "" }: MarkProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const audio = useAudio();
  const surging = reactive && audio.playing;
  const svgRef = useRef<SVGSVGElement>(null);
  const shineRef = useRef<SVGLinearGradientElement>(null);
  const surgeRef = useRef(surging);
  surgeRef.current = surging;
  const still = useMemo(() => ribbonPath(), []);
  const width = (size * (LOGO_W + PAD * 2)) / (LOGO_H + PAD * 2);

  useEffect(() => {
    if (!animated) return;
    const svg = svgRef.current;
    if (!svg) return;
    const paths = Array.from(svg.querySelectorAll<SVGPathElement>("path[data-ribbon]"));
    let raf = 0;
    let last = performance.now();
    let phase = 0;
    let amount = 0;
    let shineT = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const target = surgeRef.current ? 4.6 : 2.2;
      amount += (target - amount) * Math.min(1, dt * 3); // ease between calm and surge
      phase += dt * ((Math.PI * 2) / (surgeRef.current ? 1.6 : 4.8));
      const d = ribbonPath(phase, amount);
      for (const p of paths) p.setAttribute("d", d);
      // Shine: rests for ~3 s, then sweeps across in ~2.5 s.
      shineT = (shineT + dt) % 5.5;
      const k = shineT < 3 ? 0 : (shineT - 3) / 2.5;
      shineRef.current?.setAttribute("gradientTransform", `translate(${-40 + k * 230} 0)`);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [animated]);

  return (
    <svg
      ref={svgRef}
      className={`logo-mark ${intro ? "logo-intro" : ""} ${surging ? "is-surging" : ""} ${className}`}
      width={width}
      height={size}
      viewBox={VB}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={`${uid}-fill`} x1="0" y1="0" x2={LOGO_W} y2="0" gradientUnits="userSpaceOnUse">
          {LOGO_STOPS.map((s) => (
            <stop key={s.offset} offset={s.offset} stopColor={s.color} />
          ))}
        </linearGradient>
        {/* Gloss on top, soft shadow underneath — the ribbon's 3D look. */}
        <linearGradient id={`${uid}-gloss`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.5" />
          <stop offset="0.42" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#1a0b24" stopOpacity="0.32" />
        </linearGradient>
        {/* A narrow highlight band that sweeps across the ribbon. */}
        <linearGradient ref={shineRef} id={`${uid}-shine`} x1="-30" y1="0" x2="0" y2="0" gradientUnits="userSpaceOnUse" gradientTransform="translate(-40 0)">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.6" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path data-ribbon d={still} fill={mono ? "currentColor" : `url(#${uid}-fill)`} />
      {!mono && (
        <>
          <path data-ribbon d={still} fill={`url(#${uid}-gloss)`} />
          <path data-ribbon d={still} fill={`url(#${uid}-shine)`} />
        </>
      )}
    </svg>
  );
}

/** Full lockup: ribbon + "ContentVoice" wordmark. `stacked` puts the word under the ribbon. */
export function Logo({
  size = 26,
  stacked = false,
  animated = true,
  intro = false,
  reactive = false,
}: {
  size?: number;
  stacked?: boolean;
  animated?: boolean;
  intro?: boolean;
  reactive?: boolean;
}) {
  return (
    <span className={`logo ${stacked ? "logo-stacked" : ""}`} style={{ ["--logo-size" as string]: `${size}px` } as React.CSSProperties}>
      <LogoMark size={stacked ? size * 2.2 : size} animated={animated} intro={intro} reactive={reactive} />
      <span className="logo-word">
        Content<b>Voice</b>
      </span>
    </span>
  );
}
