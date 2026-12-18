"use client";

import { createContext, useCallback, useContext, useState } from "react";
import { Icon } from "./Icon";

type Toast = { id: number; text: string; kind: "info" | "ok" | "error"; out?: boolean; action?: { label: string; href: string } };
const Ctx = createContext<(text: string, kind?: Toast["kind"], action?: Toast["action"]) => void>(() => {});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [list, setList] = useState<Toast[]>([]);
  const dismiss = useCallback((id: number) => {
    setList((l) => (l.some((t) => t.id === id) ? l.map((t) => (t.id === id ? { ...t, out: true } : t)) : l));
    setTimeout(() => setList((l) => (l.some((t) => t.id === id) ? l.filter((t) => t.id !== id) : l)), 240);
  }, []);
  const push = useCallback(
    (text: string, kind: Toast["kind"] = "info", action?: Toast["action"]) => {
      const id = Date.now() + Math.random();
      setList((l) => {
        // Don't stack identical popups (e.g. the same sample failing twice).
        if (l.some((t) => t.text === text && t.kind === kind && !t.out)) return l;
        return [...l.slice(-2), { id, text, kind, action }];
      });
      setTimeout(() => dismiss(id), kind === "error" ? 6500 : 3800);
    },
    [dismiss],
  );
  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {list.map((t) => (
          <div key={t.id} className={`toast ${t.kind} ${t.out ? "is-out" : ""}`} role={t.kind === "error" ? "alert" : undefined}>
            <Icon name={t.kind === "ok" ? "check" : t.kind === "error" ? "alert" : "info"} size={18} />
            <span style={{ flex: 1 }}>{t.text}</span>
            {t.action && (
              <a href={t.action.href} style={{ fontWeight: 700, textDecoration: "underline" }}>
                {t.action.label}
              </a>
            )}
            <button className="icon-btn" aria-label="Dismiss" onClick={() => dismiss(t.id)}>
              <Icon name="x" size={16} />
            </button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);
