import { requireUser } from "@/lib/api";
import { forwardEditor, isEditorEngine } from "@/lib/editor";

export const runtime = "nodejs";
export const maxDuration = 120;

type Ctx = { params: Promise<{ engine: string }> };

/** The Audio Lab's own calls: reload the page, fetch the audio, export MP3. */
async function handle(req: Request, { params }: Ctx) {
  const { engine } = await params;
  if (!isEditorEngine(engine)) return Response.json({ detail: "Unknown editor." }, { status: 404 });
  const a = await requireUser();
  if ("error" in a) return Response.json({ detail: "Your session has ended. Log in again and reopen the editor." }, { status: 401 });
  return forwardEditor(req, a.user.token, `/api/v1/user/${engine}/editor`, engine);
}

export const GET = handle;
export const POST = handle;
