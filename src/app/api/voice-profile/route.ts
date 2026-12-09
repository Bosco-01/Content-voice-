import { fail, ok, requireUser } from "@/lib/api";
import { voiceProfile } from "@/lib/backend";
import { api } from "@/lib/cvapi";

export const runtime = "nodejs";
export const maxDuration = 120;

// Vercel caps request bodies at 4.5 MB.
const MAX_BYTES = 4 * 1024 * 1024;

export async function GET() {
  const a = await requireUser();
  if ("error" in a) return a.error;
  return ok({ status: await voiceProfile(a.user.token) });
}

/** Uploads a recording of the user's voice to the backend, which builds their cloned voice from it. */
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
  if (file.type && !file.type.startsWith("audio/") && file.type !== "video/webm") return fail(415, "That isn't an audio file. Use MP3, WAV, M4A or WebM.");

  const out = new FormData();
  out.append("voice_sample", file, file.name || "voice-sample.webm");
  const r = await api("/api/v1/user/voice-profile", { method: "POST", token: a.user.token, form: out, timeoutMs: 110_000 });
  if (!r.ok) return fail(r.status === 422 ? 400 : r.status, r.error);
  return ok({ status: await voiceProfile(a.user.token) });
}
