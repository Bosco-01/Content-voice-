import { ok } from "@/lib/api";
import { currentUser } from "@/lib/session";
import { usageFrom } from "@/lib/usage";

export async function GET() {
  const user = await currentUser();
  if (!user) return ok({ user: null });
  return ok({
    user: { id: user.id, email: user.email, name: user.name, plan: user.plan, planName: user.planName },
    usage: usageFrom(user.quota),
  });
}
