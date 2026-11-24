"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";

export type ThemePref = "light" | "dark" | "system";
const KEY = "cv-theme";

/** Runs in <head> before paint so there's never a flash of the wrong theme. */
export const themeScript = `(function(){try{var p=localStorage.getItem('${KEY}')||'dark';var d=p==='system'?(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'):p;document.documentElement.dataset.theme=d;}catch(e){document.documentElement.dataset.theme='dark';}})();`;

function resolve(p: ThemePref) {
  if (p !== "system") return p;
  return matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

/** Switches theme with a circular reveal that grows out of the element the user tapped. */
export function applyTheme(pref: ThemePref, origin?: HTMLElement | null) {
  localStorage.setItem(KEY, pref);
  const next = resolve(pref);
  const root = document.documentElement;
  if (root.dataset.theme === next) return;
  type VT = { startViewTransition?: (cb: () => void) => unknown };
  const doc = document as unknown as VT;
  if (!doc.startViewTransition || !origin) {
    root.dataset.theme = next;
    return;
  }
  const r = origin.getBoundingClientRect();
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  root.style.setProperty("--vt-x", `${x}px`);
  root.style.setProperty("--vt-y", `${y}px`);
  root.style.setProperty("--vt-r", `${radius}px`);
  doc.startViewTransition(() => {
    root.dataset.theme = next;
  });
}

export function useThemePref() {
  const [pref, setPref] = useState<ThemePref>("dark");
  useEffect(() => {
    setPref((localStorage.getItem(KEY) as ThemePref) || "dark");
    const mq = matchMedia("(prefers-color-scheme: light)");
    const onChange = () => {
      if ((localStorage.getItem(KEY) || "dark") === "system") document.documentElement.dataset.theme = resolve("system");
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return [pref, setPref] as const;
}

/** Compact toggle for nav bars: tap to flip light/dark. */
export function ThemeToggle() {
  const [pref, setPref] = useThemePref();
  const ref = useRef<HTMLButtonElement>(null);
  const [dark, setDark] = useState(true);
  useEffect(() => setDark(document.documentElement.dataset.theme !== "light"), [pref]);
  return (
    <button
      ref={ref}
      className="icon-btn"
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title={dark ? "Light mode" : "Dark mode"}
      onClick={() => {
        const next: ThemePref = dark ? "light" : "dark";
        applyTheme(next, ref.current);
        setPref(next);
        setDark(!dark);
      }}
    >
      <span key={dark ? "d" : "l"} className="rise" style={{ display: "grid" }}>
        <Icon name={dark ? "sun" : "moon"} />
      </span>
    </button>
  );
}

/** Three-way picker for the account page. */
export function ThemePicker() {
  const [pref, setPref] = useThemePref();
  const opts: { id: ThemePref; label: string; icon: "sun" | "moon" | "auto" }[] = [
    { id: "light", label: "Light", icon: "sun" },
    { id: "dark", label: "Dark", icon: "moon" },
    { id: "system", label: "Auto", icon: "auto" },
  ];
  const idx = opts.findIndex((o) => o.id === pref);
  return (
    <div className="seg" role="group" aria-label="Theme">
      <span className="seg-thumb" style={{ width: `calc((100% - 8px) / 3)`, transform: `translateX(${idx * 100}%)` }} />
      {opts.map((o) => (
        <button
          key={o.id}
          aria-pressed={pref === o.id}
          onClick={(e) => {
            applyTheme(o.id, e.currentTarget);
            setPref(o.id);
          }}
        >
          <Icon name={o.icon} size={16} />
          {o.label}
        </button>
      ))}
    </div>
  );
}
