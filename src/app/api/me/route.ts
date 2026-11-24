import { ok } from "@/lib/api";
import { currentUser } from "@/lib/session";
import { getUsage } from "@/lib/usage";

export async function GET() {
  const user = await currentUser();
  if (!user) return ok({ user: null });
  return ok({
    user: { id: user.id, email: user.email, phone: user.phone, name: user.name, plan: user.plan },
    usage: await getUsage(user.id, user.plan),
  });
}
