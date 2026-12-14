import { requireUser } from "@/lib/api";
import { forwardEditor, isEditorEngine } from "@/lib/editor";

export const runtime = "nodejs";
export const maxDuration = 120;

/** The Audio Lab's session calls (start, heartbeat, end) and MP3 export. */
export async function POST(req: Request, { params }: { params: Promise<{ engine: string }> }) {
  const { engine } = await params;
  if (!isEditorEngine(engine)) return Response.json({ detail: "Unknown editor." }, { status: 404 });
  const a = await requireUser();
  if ("error" in a) return Response.json({ detail: "Your session has ended. Log in again and reopen the editor." }, { status: 401 });
  return forwardEditor(req, a.user.token, `/api/v1/user/${engine}/editor/create`, engine);
}
