"use client";

import { useRef } from "react";
import { useLevelVar } from "./audio";

/** The voice orb: breathes with the real audio level, pulses while playing, spins an arc while generating. */
export function Orb({ name, meta, live, busy }: { name: string; meta: string; live: boolean; busy: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useLevelVar(ref, live);
  return (
    <div ref={ref} className={`orb ${live ? "is-live" : ""} ${busy ? "is-busy" : ""}`} aria-hidden="true">
      <span className="orb-ring" />
      <span className="orb-ring" />
      <span className="orb-ring" />
      <span className="orb-arc" />
      <div className="orb-core">
        <div key={name} className="display rise" style={{ fontSize: 26 }}>
          {name}
        </div>
        <div className="muted" style={{ fontSize: 12, padding: "0 12px" }}>
          {meta}
        </div>
      </div>
    </div>
  );
}
