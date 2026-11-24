import { prisma } from "@/lib/db";
import { emailButton, emailShell, sendEmail } from "@/lib/messaging";
import { siteUrl } from "@/lib/site";
import { clipKey, remove } from "@/lib/storage";

export const runtime = "nodejs";

export const maxDuration = 300;

/**
 * Daily job:
 *  - Vercel Cron (vercel.json) calls it with "Authorization: Bearer $CRON_SECRET"
 *  - elsewhere: GET /api/cron/cleanup?key=CRON_SECRET
 * It deletes audio of expired clips (rows stay for usage + analytics) and emails a
 * renewal reminder 3 days before a paid plan ends (unless the user cancelled).
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const key = new URL(req.url).searchParams.get("key") ?? req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!secret || key !== secret) return new Response("Forbidden", { status: 403 });

  const expired = await prisma.clip.findMany({
    where: { expiresAt: { lt: new Date(), gt: new Date(Date.now() - 3 * 86_400_000) } },
    select: { id: true },
    take: 2000,
  });
  for (let i = 0; i < expired.length; i += 200) {
    await remove(...expired.slice(i, i + 200).flatMap((c) => [clipKey(c.id, "mp3"), clipKey(c.id, "wav")]));
  }

  const from = new Date(Date.now() + 2 * 86_400_000);
  const to = new Date(Date.now() + 3 * 86_400_000);
  const due = await prisma.user.findMany({
    where: { plan: { not: "FREE" }, planCancelled: false, planEndsAt: { gte: from, lt: to }, email: { not: null } },
  });
  let reminded = 0;
  for (const u of due) {
    try {
      await sendEmail(
        u.email!,
        "Your ContentVoice plan ends in 3 days",
        emailShell(
          "Keep your voices going",
          `<p>Your plan ends on <b>${u.planEndsAt!.toDateString()}</b>. Renew to keep premium voices, WAV downloads and your history.</p>
           ${emailButton(`${siteUrl()}/account`, "Renew my plan")}`,
        ),
      );
      reminded++;
    } catch (e) {
      console.error("[cron:remind]", u.id, e);
    }
  }
  return Response.json({ filesRemoved: expired.length, reminded });
}
