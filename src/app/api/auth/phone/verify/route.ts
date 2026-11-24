import { z } from "zod";
import { fail, ok, readJson } from "@/lib/api";
import { checkPhoneCode } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { normalizePhone } from "@/lib/phone";
import { createSession } from "@/lib/session";

const Body = z.object({
  phone: z.string(),
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code from the SMS."),
});

/** One step for both sign-up and log-in: a verified number either finds or creates the account. */
export async function POST(req: Request) {
  const r = await readJson(req, Body);
  if ("error" in r) return r.error;
  const phone = normalizePhone(r.data.phone);
  if (!phone) return fail(400, "Enter a Nigerian number like 0801 234 5678.", { field: "phone" });
  const err = await checkPhoneCode(phone, r.data.code);
  if (err) return fail(400, err, { field: "code" });

  const existing = await prisma.user.findUnique({ where: { phone } });
  const user =
    existing ??
    (await prisma.user.create({ data: { phone } }));
  await prisma.user.update({ where: { id: user.id }, data: { lastSeenAt: new Date() } });
  await createSession(user.id);
  return ok({ ok: true, created: !existing });
}
