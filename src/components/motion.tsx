"use client";

import { useEffect, useRef, useState } from "react";

/** Fades/rises children in when they scroll into view (once). `d` staggers siblings. */
export function Reveal({
  children,
  d = 0,
  as: Tag = "div",
  className = "",
  style,
}: {
  children: React.ReactNode;
  d?: number;
  as?: "div" | "section" | "li" | "article";
  className?: string;
  style?: React.CSSProperties;
}) {
  const ref = useRef<HTMLElement>(null);
  const [inView, setIn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setIn(true);
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const El = Tag as "div";
  return (
    <El
      ref={ref as React.RefObject<HTMLDivElement>}
      className={`reveal ${inView ? "is-in" : ""} ${className}`}
      style={{ ...style, ["--d" as string]: d } as React.CSSProperties}
    >
      {children}
    </El>
  );
}

/** Splits a headline so each word springs up in sequence. */
export function Words({ text, offset = 0 }: { text: string; offset?: number }) {
  return (
    <span className="words" aria-label={text}>
      {text.split(" ").map((w, i) => (
        <span key={i} aria-hidden="true" style={{ ["--w" as string]: i + offset } as React.CSSProperties}>
          {w}
          {" "}
        </span>
      ))}
    </span>
  );
}

/** Animates a number toward its value (eased), e.g. the usage meter. */
export function CountUp({ value, format = (n: number) => n.toLocaleString() }: { value: number; format?: (n: number) => string }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    const dur = 900;
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / dur);
      const e = 1 - Math.pow(1 - k, 4);
      setShown(Math.round(a + (value - a) * e));
      if (k < 1) raf = requestAnimationFrame(step);
      else from.current = value;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <span className="num">{format(shown)}</span>;
}
