"use client";

/** Fire-and-forget analytics (PRD §12). Never blocks the UI, never throws. */
export type EventName =
  | "preview_played"
  | "voice_selected"
  | "generate_clicked"
  | "download_completed"
  | "error_shown"
  | "sign_in"
  | "sign_up"
  | "upgrade_click"
  | "hero_demo_played"
  | "editor_opened";

export function track(name: EventName, props?: Record<string, string | number | boolean | null>) {
  try {
    const body = JSON.stringify({ name, props });
    if (navigator.sendBeacon) navigator.sendBeacon("/api/events", new Blob([body], { type: "application/json" }));
    else fetch("/api/events", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true });
  } catch {
    /* ignore */
  }
}
