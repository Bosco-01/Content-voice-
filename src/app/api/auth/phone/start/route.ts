import { z } from "zod";
import { fail, ok, readJson } from "@/lib/api";
import { startPhoneCode } from "@/lib/auth";
import { maskPhone, normalizePhone } from "@/lib/phone";
import { rateLimit } from "@/lib/rate-limit";

const Body = z.object({ phone: z.string().min(7, "Enter your phone number.") });

export async function POST(req: Request) {
  const r = await readJson(req, Body);
  if ("error" in r) return r.error;
  const phone = normalizePhone(r.data.phone);
  if (!phone) return fail(400, "Enter a Nigerian number like 0801 234 5678.", { field: "phone" });
  if (!rateLimit(`otp:${phone}`, 1, 30_000).ok) return fail(429, "We just sent a code. Wait 30 seconds before asking again.");
  try {
    const res = await startPhoneCode(phone);
    if (!res.ok) return fail(429, res.message);
  } catch (e) {
    console.error("[otp]", e);
    return fail(502, "We couldn't send the SMS right now. Try again, or use email instead.");
  }
  return ok({ ok: true, phone, masked: maskPhone(phone) });
}
