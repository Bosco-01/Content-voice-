import { ok } from "@/lib/api";
import { currentUser } from "@/lib/session";
import { listVoices } from "@/lib/voices";

export async function GET() {
  const user = await currentUser();
  return ok({ voices: await listVoices(user?.id, user?.token) });
}
