"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { useToast } from "@/components/toast";
import type { VoiceProfile, VoiceProfileState } from "@/lib/catalog";

const SCRIPT =
  "Good morning. My name is on this recording because I want ContentVoice to learn how I speak. I read clearly, at my normal pace, in a quiet room.";
const MAX_SECS = 30;

const STATUS: Record<string, { label: string; tone: string; text: string }> = {
  ready: { label: "Ready", tone: "badge-accent", text: "Your voice is ready. Pick it in the studio or from the library." },
  processing: { label: "Preparing", tone: "", text: "We're preparing your voice. This usually takes a minute." },
  failed: { label: "Try again", tone: "", text: "That recording didn't work. Record again in a quiet room." },
  missing: { label: "Not set up", tone: "", text: "Record about 20 seconds of yourself reading the line below, or upload a recording." },
  unknown: { label: "Unknown", tone: "", text: "We couldn't check your voice right now. You can still upload a recording." },
};

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" }) : "");

/** Records (or uploads) a short sample so the backend can build the user's own voice profile. */
export function MyVoice({ state: initial, enabled }: { state: VoiceProfileState; enabled: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [state, setState] = useState(initial);
  const [name, setName] = useState("");
  const [recording, setRecording] = useState(false);
  const [secs, setSecs] = useState(0);
  const [take, setTake] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<number | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const previewUrl = useRef<string>("");

  useEffect(() => {
    setState(initial);
  }, [initial]);
  useEffect(() => () => {
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
  }, []);
  useEffect(() => {
    if (!recording) return;
    const t = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [recording]);
  useEffect(() => {
    if (recording && secs >= MAX_SECS) rec.current?.stop();
  }, [recording, secs]);

  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(stream);
      const parts: Blob[] = [];
      r.ondataavailable = (e) => e.data.size && parts.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        setRecording(false);
        const blob = new Blob(parts, { type: r.mimeType || "audio/webm" });
        if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
        previewUrl.current = URL.createObjectURL(blob);
        setTake(blob);
      };
      rec.current = r;
      setTake(null);
      setSecs(0);
      r.start();
      setRecording(true);
    } catch {
      toast("We couldn't use your microphone. Allow access in the browser, or upload a recording instead.", "error");
    }
  };

  const upload = async (blob: Blob, filename: string) => {
    setBusy(true);
    const form = new FormData();
    form.append("voice_sample", blob, filename);
    const q = name.trim() ? `?${new URLSearchParams({ name: name.trim() })}` : "";
    const res = await fetch(`/api/voice-profile${q}`, { method: "POST", body: form });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return toast(data.error ?? "Upload failed. Please try again.", "error");
    setState((prev) => ({
      status: data.status ?? prev.status,
      engine: data.engine ?? prev.engine,
      profiles: Array.isArray(data.profiles) ? data.profiles : prev.profiles,
    }));
    setTake(null);
    setName("");
    toast("Got it — your voice sample was uploaded.", "ok");
    router.refresh();
  };

  const remove = async (p: VoiceProfile) => {
    if (!confirm(`Delete "${p.name}"? Clips you already made keep their audio.`)) return;
    setDeleting(p.id);
    const res = await fetch(`/api/voice-profile?id=${p.id}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    setDeleting(null);
    if (!res.ok) return toast(data.error ?? "Couldn't delete that voice sample. Please try again.", "error");
    setState((prev) => ({
      status: data.status ?? prev.status,
      engine: data.engine ?? prev.engine,
      profiles: Array.isArray(data.profiles) ? data.profiles : prev.profiles.filter((x) => x.id !== p.id),
    }));
    toast("Voice sample deleted.", "ok");
    router.refresh();
  };

  const s = STATUS[state.status] ?? STATUS.unknown;
  const ext = take?.type.includes("ogg") ? "ogg" : take?.type.includes("mp4") ? "m4a" : "webm";

  return (
    <section id="my-voice" className="card rise" style={{ padding: 22, display: "flex", flexDirection: "column", gap: 14, scrollMarginTop: 90 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span className="gen-circle" style={{ width: 44, height: 44, flexBasis: 44, margin: 0 }}>
            <Icon name="mic" size={20} />
          </span>
          <div>
            <h2 style={{ fontSize: 17, fontWeight: 700 }}>My voice</h2>
            <p className="muted" style={{ fontSize: 14 }}>
              {enabled ? s.text : "Using your own recorded voice is available on paid plans."}
            </p>
          </div>
        </div>
        <span className={`badge ${s.tone}`}>{s.label}</span>
      </div>

      {enabled && (
        <>
          <blockquote className="notice" style={{ margin: 0, fontSize: 15, lineHeight: 1.6 }}>
            “{SCRIPT}”
          </blockquote>
          <label className="field" style={{ maxWidth: 360 }}>
            <span className="label">Name this voice (optional)</span>
            <input className="input" maxLength={80} placeholder="e.g. My narration voice" value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            {recording ? (
              <button className="btn btn-primary" onClick={() => rec.current?.stop()}>
                <Icon name="pause" size={16} /> Stop · {secs}s / {MAX_SECS}s
              </button>
            ) : (
              <button className="btn btn-primary" onClick={start} disabled={busy}>
                <Icon name="mic" size={16} /> {take ? "Record again" : state.status === "ready" ? "Record a new sample" : "Start recording"}
              </button>
            )}
            <button className="btn btn-ghost" onClick={() => fileRef.current?.click()} disabled={busy || recording}>
              <Icon name="download" size={16} style={{ transform: "rotate(180deg)" }} /> Upload a file
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="audio/*"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) upload(f, f.name);
              }}
            />
          </div>
          {take && !recording && (
            <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              <audio controls src={previewUrl.current} style={{ height: 36, maxWidth: "100%" }} />
              <button className="btn btn-primary btn-sm" onClick={() => upload(take, `my-voice.${ext}`)} disabled={busy || secs < 5}>
                {busy ? "Uploading…" : "Use this recording"}
              </button>
              {secs < 5 && <span className="dim" style={{ fontSize: 13 }}>Record at least 5 seconds.</span>}
            </div>
          )}
        </>
      )}

      {state.profiles.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <h3 style={{ fontSize: 14, fontWeight: 650 }}>Your voice samples</h3>
          {state.profiles.map((p) => {
            const ps = STATUS[p.status] ?? STATUS.unknown;
            return (
              <div key={p.id} className="notice" style={{ margin: 0, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <Icon name="mic" size={16} />
                <span style={{ flex: 1, minWidth: 140 }}>
                  {p.name}
                  <span className="dim" style={{ fontSize: 12 }}>
                    {" "}
                    · {ps.label}
                    {p.createdAt ? ` · ${when(p.createdAt)}` : ""}
                  </span>
                </span>
                {p.status === "ready" && (
                  <Link
                    className="btn btn-ghost btn-sm"
                    href={`/studio?voice=profile-${p.id}`}
                    onClick={() => localStorage.setItem("cv-voice", `profile-${p.id}`)}
                  >
                    Use in studio
                  </Link>
                )}
                <button className="btn btn-quiet btn-sm" onClick={() => remove(p)} disabled={deleting !== null}>
                  {deleting === p.id ? "Deleting…" : "Delete"}
                </button>
              </div>
            );
          })}
        </div>
      )}

      <p className="dim" style={{ fontSize: 12 }}>
        Only record your own voice, or a voice you have written permission to use.
      </p>
    </section>
  );
}
