import { api, API_BASE } from "@/lib/cvapi";
import { isEditorEngine, rewriteEditorPage } from "@/lib/editor";
import { currentUser } from "@/lib/session";

export const runtime = "nodejs";
export const maxDuration = 60;

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** A small page in the app's colours for when the editor can't open. */
function notice(title: string, text: string, status: number) {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Audio editor · ContentVoice</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#130022;color:#fbf7ff;font:16px/1.5 system-ui,sans-serif;padding:24px}
main{max-width:440px;background:#21102f;border:1px solid #4a2c5c;border-radius:20px;padding:28px}h1{font-size:20px;margin:0 0 8px}p{color:#c6b8d0;margin:0 0 20px}
a{display:inline-block;background:#d7f264;color:#1a0b2e;font-weight:700;text-decoration:none;border-radius:999px;padding:10px 20px}</style></head>
<body><main><h1>${esc(title)}</h1><p>${esc(text)}</p><a href="/studio">Back to Studio</a></main></body></html>`;
  return new Response(html, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}

/**
 * Opens the backend's Audio Lab on the user's latest clip (?engine=gtts for standard
 * voices, clone for voice presets). The backend keeps that clip for 20 minutes.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const engine = url.searchParams.get("engine") ?? "gtts";
  if (!isEditorEngine(engine)) return notice("Unknown editor", "Open the editor from the Studio player.", 404);
  const user = await currentUser();
  if (!user) return Response.redirect(new URL(`/login?next=${encodeURIComponent(url.pathname + url.search)}`, url), 302);

  const made = await api<{ editor_url?: string }>(`/api/v1/user/${engine}/editor/create`, { method: "POST", token: user.token, timeoutMs: 20_000 });
  if (!made.ok) {
    const gone = made.status === 404;
    return notice(
      gone ? "Nothing to edit yet" : "The editor couldn't open",
      gone ? "The editor works on your latest clip for 20 minutes after you make it. Generate a clip in Studio, then press Edit." : made.error,
      gone ? 404 : 502,
    );
  }
  const res = await fetch(`${API_BASE}/api/v1/user/${engine}/editor`, { headers: { Authorization: `Bearer ${user.token}` }, cache: "no-store", signal: AbortSignal.timeout(20_000) }).catch(() => null);
  if (!res?.ok) return notice("The editor couldn't open", "Please go back to Studio and try again.", 502);
  const page = rewriteEditorPage(await res.text(), engine, url.origin);
  if (!page) return notice("The editor couldn't open", "The editor page came back in a form we don't recognise. Please try again later.", 502);
  return new Response(page, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}
