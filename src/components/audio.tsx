"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

/**
 * One shared audio engine for the whole app:
 *  - only one thing plays at a time (starting a preview stops the result, and vice versa)
 *  - a Web Audio analyser exposes the live loudness, which drives the orb and equalisers
 */
type State = { id: string | null; playing: boolean; loading: boolean; time: number; duration: number; error: string | null; /** Bumps on every failure, so each failed attempt can be reported. */ errorSeq: number };

type Ctx = State & {
  toggle: (id: string, src: string) => void;
  play: (id: string, src: string) => void;
  pause: () => void;
  seek: (id: string, src: string, fraction: number) => void;
  /** Live level 0..1 (smoothed). Read inside rAF; doesn't re-render. */
  levelRef: React.RefObject<number>;
  bandsRef: React.RefObject<number[]>;
};

const AudioCtx = createContext<Ctx | null>(null);

export function AudioProvider({ children }: { children: React.ReactNode }) {
  const el = useRef<HTMLAudioElement | null>(null);
  const ctx = useRef<AudioContext | null>(null);
  const analyser = useRef<AnalyserNode | null>(null);
  const levelRef = useRef(0);
  const bandsRef = useRef<number[]>(new Array(16).fill(0));
  const [s, set] = useState<State>({ id: null, playing: false, loading: false, time: 0, duration: 0, error: null, errorSeq: 0 });
  const failedRef = useRef(false);
  const idRef = useRef<string | null>(null);

  useEffect(() => {
    const a = new Audio();
    a.preload = "metadata";
    a.crossOrigin = "anonymous";
    el.current = a;
    const upd = (patch: Partial<State>) => set((p) => ({ ...p, ...patch }));
    a.addEventListener("play", () => upd({ playing: true, error: null }));
    a.addEventListener("pause", () => upd({ playing: false }));
    a.addEventListener("waiting", () => upd({ loading: true }));
    a.addEventListener("canplay", () => upd({ loading: false }));
    a.addEventListener("playing", () => upd({ loading: false }));
    a.addEventListener("loadedmetadata", () => upd({ duration: isFinite(a.duration) ? a.duration : 0 }));
    a.addEventListener("timeupdate", () => upd({ time: a.currentTime }));
    a.addEventListener("ended", () => upd({ playing: false, time: 0 }));
    a.addEventListener("error", () => {
      if (!a.getAttribute("src")) return; // clearing the source isn't a failure
      failedRef.current = true;
      set((p) => ({ ...p, playing: false, loading: false, error: "We couldn't play that audio.", errorSeq: p.errorSeq + 1 }));
    });

    let raf = 0;
    const data = new Uint8Array(256);
    const tick = () => {
      const an = analyser.current;
      if (an && !a.paused) {
        an.getByteFrequencyData(data);
        let sum = 0;
        const bands = bandsRef.current;
        const per = Math.floor(96 / bands.length);
        for (let b = 0; b < bands.length; b++) {
          let v = 0;
          for (let i = 0; i < per; i++) v += data[2 + b * per + i];
          const val = v / per / 255;
          bands[b] = bands[b] * 0.55 + val * 0.45;
          sum += val;
        }
        levelRef.current = levelRef.current * 0.6 + Math.min(1, (sum / bands.length) * 1.8) * 0.4;
      } else {
        levelRef.current *= 0.85;
        bandsRef.current.forEach((v, i) => (bandsRef.current[i] = v * 0.85));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      a.pause();
      a.src = "";
    };
  }, []);

  /** The analyser needs a user gesture to start, so it's wired on first play. */
  const ensureGraph = () => {
    if (ctx.current || !el.current) return;
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const c = new AC();
      const src = c.createMediaElementSource(el.current);
      const an = c.createAnalyser();
      an.fftSize = 512;
      an.smoothingTimeConstant = 0.7;
      src.connect(an);
      an.connect(c.destination);
      ctx.current = c;
      analyser.current = an;
    } catch {
      /* visual only — playback still works without the analyser */
    }
  };

  const load = (id: string, src: string) => {
    const a = el.current!;
    // A new clip, or another try at one that failed: (re)load it.
    if (idRef.current !== id || failedRef.current) {
      idRef.current = id;
      failedRef.current = false;
      a.src = src;
      set((p) => ({ ...p, id, time: 0, duration: 0, loading: true, error: null }));
    }
    return a;
  };

  const play = useCallback((id: string, src: string) => {
    ensureGraph();
    ctx.current?.resume();
    const a = load(id, src);
    a.play().catch((e: Error) => {
      // AbortError = interrupted by another play/pause; the media "error" event reports load failures itself.
      if (e.name === "AbortError" || failedRef.current) return set((p) => ({ ...p, loading: false }));
      failedRef.current = true;
      set((p) => ({ ...p, playing: false, loading: false, error: "We couldn't play that audio.", errorSeq: p.errorSeq + 1 }));
    });
  }, []);

  const pause = useCallback(() => el.current?.pause(), []);

  const toggle = useCallback(
    (id: string, src: string) => {
      const a = el.current;
      if (a && idRef.current === id && !a.paused) a.pause();
      else play(id, src);
    },
    [play],
  );

  const seek = useCallback(
    (id: string, src: string, fraction: number) => {
      const a = load(id, src);
      const go = () => {
        if (isFinite(a.duration)) a.currentTime = Math.max(0, Math.min(a.duration - 0.05, fraction * a.duration));
      };
      if (a.readyState >= 1) go();
      else a.addEventListener("loadedmetadata", go, { once: true });
      if (a.paused) play(id, src);
    },
    [play],
  );

  return <AudioCtx.Provider value={{ ...s, toggle, play, pause, seek, levelRef, bandsRef }}>{children}</AudioCtx.Provider>;
}

export function useAudio() {
  const c = useContext(AudioCtx);
  if (!c) throw new Error("useAudio outside AudioProvider");
  return c;
}

/** Writes the live level into a CSS variable on an element every frame (no React re-renders). */
export function useLevelVar(ref: React.RefObject<HTMLElement | null>, active: boolean) {
  const { levelRef } = useAudio();
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      ref.current?.style.setProperty("--lvl", active ? levelRef.current.toFixed(3) : "0");
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [active, levelRef, ref]);
}

export function fmtTime(s: number) {
  if (!isFinite(s) || s < 0) s = 0;
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return `${m}:${String(r).padStart(2, "0")}`;
}
