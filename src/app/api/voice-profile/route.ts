import { fail, ok, requireUser } from "@/lib/api";
import { voiceProfileState } from "@/lib/catalog";
import { api } from "@/lib/cvapi";

export const runtime = "nodejs";
export const maxDuration = 120;

// Vercel caps request bodies at 4.5 MB.
const MAX_BYTES = 4 * 1024 * 1024;

/** GET /api/v1/user/voice-profile plus uploaded voices from /api/v1/user/voices. */
export async function GET() {
  const a = await requireUser();
  if ("error" in a) return a.error;
  return ok(await voiceProfileState(a.user.token));
}

/** POST /api/v1/user/voice-profile (multipart voice_sample, optional ?name=). */
export async function POST(req: Request) {
  const a = await requireUser();
  if ("error" in a) return a.error;
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return fail(400, "We couldn't read that upload. Please try again.");
  }
  const file = form.get("voice_sample");
  if (!(file instanceof File) || file.size === 0) return fail(400, "Choose or record an audio file first.");
  if (file.size > MAX_BYTES) return fail(413, "That recording is too large. Keep it under 4 MB — about 30 seconds is plenty.");
  if (file.type && !file.type.startsWith("audio/") && file.type !== "video/webm") {
    return fail(415, "That isn't an audio file. Use MP3, WAV, M4A or WebM.");
  }

  const out = new FormData();
  out.append("voice_sample", file, file.name || "voice-sample.webm");
  const name = (new URL(req.url).searchParams.get("name") ?? "").trim().slice(0, 80);
  const query = name ? `?${new URLSearchParams({ name })}` : "";
  const r = await api("/api/v1/user/voice-profile" + query, { method: "POST", token: a.user.token, form: out, timeoutMs: 110_000 });
  if (!r.ok) return fail(r.status === 422 ? 400 : r.status, r.error);
  return ok(await voiceProfileState(a.user.token));
}

/** DELETE /api/v1/user/voice-profiles/{profile_id} (?id=<profile id>). */
export async function DELETE(req: Request) {
  const a = await requireUser();
  if ("error" in a) return a.error;
  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) return fail(400, "Pick a voice sample to delete.");
  const r = await api(`/api/v1/user/voice-profiles/${id}`, { method: "DELETE", token: a.user.token });
  if (!r.ok) return fail(r.status, r.status === 404 ? "That voice sample is already gone." : r.error);
  return ok(await voiceProfileState(a.user.token));
}
