import "server-only";
import { API_BASE } from "./cvapi";

/**
 * The backend's Audio Lab: a ready-made page for trimming and shaping the user's latest
 * clip. The backend serves it only with the user's bearer token and has no CORS, so we
 * serve it from our own origin and pass its calls through /api/editor/<engine>, adding
 * the token on the server. The page never sees the real token.
 */
export type EditorEngine = "gtts" | "clone";
export const isEditorEngine = (v: string): v is EditorEngine => v === "gtts" || v === "clone";

const BOOT = /window\.CONTENTVOICE_EDITOR=(\{.*?\});<\/script>/s;

/** Points the page at our pass-through and removes the token from it. */
export function rewriteEditorPage(html: string, engine: EditorEngine, origin: string): string | null {
  const m = BOOT.exec(html);
  if (!m) return null;
  let boot: Record<string, unknown>;
  try {
    boot = JSON.parse(m[1]);
  } catch {
    return null;
  }
  const safe = {
    ...boot,
    apiBaseUrl: origin,
    editorEndpoint: `${origin}/api/editor/${engine}`,
    editorCreateEndpoint: `${origin}/api/editor/${engine}/create`,
    // The page only checks that a token exists; our pass-through ignores this one.
    accessToken: "via-contentvoice",
  };
  const json = JSON.stringify(safe).replace(/</g, "\\u003c");
  return html.replace(m[0], `window.CONTENTVOICE_EDITOR=${json};</script>`);
}

/** Forwards one editor call to the backend with the user's token. */
export async function forwardEditor(req: Request, token: string, backendPath: string, engine: EditorEngine): Promise<Response> {
  const url = new URL(req.url);
  const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
  const session = req.headers.get("x-editor-session");
  if (session) headers["X-Editor-Session"] = session;
  const type = req.headers.get("content-type");
  if (type) headers["Content-Type"] = type;
  const body = req.method === "GET" || req.method === "HEAD" ? undefined : await req.arrayBuffer();

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${backendPath}${url.search}`, { method: req.method, headers, body, cache: "no-store", signal: AbortSignal.timeout(110_000) });
  } catch {
    return Response.json({ detail: "We couldn't reach the editor. Check your connection and try again." }, { status: 502 });
  }
  const outType = res.headers.get("content-type") || "application/octet-stream";
  if (outType.includes("text/html")) {
    const page = rewriteEditorPage(await res.text(), engine, url.origin);
    if (!page) return Response.json({ detail: "The editor page couldn't be loaded." }, { status: 502 });
    return new Response(page, { status: res.status, headers: { "Content-Type": outType, "Cache-Control": "no-store" } });
  }
  const out = new Headers({ "Content-Type": outType, "Cache-Control": "no-store" });
  const disp = res.headers.get("content-disposition");
  if (disp) out.set("Content-Disposition", disp);
  return new Response(res.body, { status: res.status, headers: out });
}
