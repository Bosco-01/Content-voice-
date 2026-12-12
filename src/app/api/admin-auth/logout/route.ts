import { ok } from "@/lib/api";
import { destroyAdminSession } from "@/lib/admin";

export async function POST() {
  await destroyAdminSession();
  return ok({ ok: true });
}
