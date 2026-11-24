import "server-only";
import { createHash, randomBytes, randomInt } from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "./db";
import { emailButton, emailShell, sendEmail, sendSms } from "./messaging";
import { siteUrl } from "./site";

export const hashPassword = (pw: string) => bcrypt.hash(pw, 11);
export const checkPassword = (pw: string, hash: string) => bcrypt.compare(pw, hash);
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;

export async function startPhoneCode(phone: string) {
  const recent = await prisma.otpCode.count({
    where: { phone, createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) } },
  });
  if (recent >= 5) return { ok: false as const, message: "Too many codes requested. Please wait an hour and try again." };
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await prisma.otpCode.create({
    data: { phone, codeHash: sha(`${phone}:${code}`), expiresAt: new Date(Date.now() + OTP_TTL_MS) },
  });
  await sendSms(phone, `Your ContentVoice code is ${code}. It expires in 10 minutes. Don't share it with anyone.`);
  return { ok: true as const };
}

export async function checkPhoneCode(phone: string, code: string) {
  const otp = await prisma.otpCode.findFirst({ where: { phone }, orderBy: { createdAt: "desc" } });
  if (!otp || otp.expiresAt < new Date()) return "That code has expired. Tap “Send a new code”.";
  if (otp.attempts >= OTP_MAX_ATTEMPTS) return "Too many wrong tries. Tap “Send a new code”.";
  if (otp.codeHash !== sha(`${phone}:${code}`)) {
    await prisma.otpCode.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
    return "That code isn't right. Check the SMS and try again.";
  }
  await prisma.otpCode.deleteMany({ where: { phone } });
  return null;
}

export async function startPasswordReset(email: string) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return; // Same response either way, so emails can't be probed.
  const token = randomBytes(32).toString("base64url");
  await prisma.passwordReset.create({
    data: { userId: user.id, tokenHash: sha(token), expiresAt: new Date(Date.now() + 60 * 60 * 1000) },
  });
  const link = `${siteUrl()}/reset/${token}`;
  await sendEmail(
    email,
    "Reset your ContentVoice password",
    emailShell(
      "Reset your password",
      `<p>Tap the button to choose a new password. The link works for one hour.</p>${emailButton(link, "Choose a new password")}
       <p style="color:#6B7080;font-size:13px;">Didn't ask for this? You can ignore this email — your password stays the same.</p>`,
    ),
  );
}

export async function finishPasswordReset(token: string, password: string) {
  const row = await prisma.passwordReset.findUnique({ where: { tokenHash: sha(token) } });
  if (!row || row.usedAt || row.expiresAt < new Date()) return null;
  const passwordHash = await hashPassword(password);
  await prisma.$transaction([
    prisma.passwordReset.update({ where: { id: row.id }, data: { usedAt: new Date() } }),
    prisma.user.update({ where: { id: row.userId }, data: { passwordHash } }),
  ]);
  return row.userId;
}
