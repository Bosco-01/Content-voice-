import "server-only";

/**
 * Lenhub email + SMS — the provider PluserGames, Trios and BuzzyCash use.
 * Email: POST {base}/send/email/api   SMS: POST {base}/sendsms/api (same as buzzycash sendSmsViaLenhub).
 * Without keys (dev), messages are printed to the server log instead.
 */
const base = () => (process.env.LENHUB_API_BASE ?? "").replace(/\/+$/, "");
const lenhub = () => !!(base() && process.env.LENHUB_CLIENT_ID && process.env.LENHUB_API_KEY);

export const emailConfigured = () => lenhub() && !!process.env.LENHUB_SENDER_ID;
export const smsConfigured = () => lenhub() && !!process.env.LENHUB_SMS_SENDER_ID;

async function post(path: string, body: Record<string, unknown>) {
  const res = await fetch(`${base()}/${path}`, {
    method: "POST",
    headers: {
      accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.LENHUB_API_KEY}`,
    },
    body: JSON.stringify({ client_id: process.env.LENHUB_CLIENT_ID, ...body }),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Lenhub ${path} failed (${res.status}): ${detail.slice(0, 200)}`);
  }
}

export async function sendEmail(to: string, subject: string, html: string, greetings = "Hello") {
  if (!emailConfigured()) {
    if (process.env.NODE_ENV === "production") throw new Error("Email is not configured");
    const links = [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
    console.log(
      `[email:dev] to=${to} subject="${subject}"\n${html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 600)}` +
        (links.length ? `\n[email:dev] links: ${links.join(" ")}` : ""),
    );
    return;
  }
  await post("send/email/api", {
    subject,
    message: html,
    Sender_id: process.env.LENHUB_SENDER_ID,
    recipient: to,
    greetings,
  });
}

/** phone in +234… form. */
export async function sendSms(phone: string, message: string) {
  if (!smsConfigured()) {
    if (process.env.NODE_ENV === "production") throw new Error("SMS is not configured");
    console.log(`[sms:dev] to=${phone} ${message}`);
    return;
  }
  await post("sendsms/api", {
    receiver_number: phone.replace(/^\+/, ""),
    message,
    sender_id: process.env.LENHUB_SMS_SENDER_ID,
    types: "2",
  });
}

/** Branded, inline-styled email shell (email clients ignore stylesheets). */
export function emailShell(title: string, bodyHtml: string) {
  return `<!doctype html><html><body style="margin:0;background:#F5F0E8;padding:24px 12px;font-family:Arial,Helvetica,sans-serif;color:#25182F;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center">
<table role="presentation" width="100%" style="max-width:480px;background:#FFFFFF;border-radius:20px;overflow:hidden;" cellspacing="0" cellpadding="0">
<tr><td style="background:#25182F;padding:20px 26px;font:700 20px Arial,sans-serif;color:#F5F0E8;letter-spacing:-0.5px;">Content<span style="color:#D9F36A;">Voice</span><div style="font:12px Arial,sans-serif;color:#A99ABF;letter-spacing:0;margin-top:4px;">Every voice deserves to be heard.</div></td></tr><tr><td style="height:4px;background:linear-gradient(90deg,#D9F36A,#FF705E,#D946C4,#8B5CF6);font-size:0;line-height:0;">&nbsp;</td></tr>
<tr><td style="padding:26px;">
<h1 style="margin:0 0 12px;font:700 22px/1.25 Arial,sans-serif;letter-spacing:-0.4px;">${title}</h1>
<div style="font:15px/1.6 Arial,sans-serif;color:#3E4450;">${bodyHtml}</div>
</td></tr>
<tr><td style="padding:14px 26px;background:#F5F0E8;font:12px/1.5 Arial,sans-serif;color:#63566F;">ContentVoice · a Maekandex product</td></tr>
</table></td></tr></table></body></html>`;
}

export function emailButton(href: string, label: string) {
  return `<p style="margin:22px 0;"><a href="${href}" style="display:inline-block;background:#D9F36A;color:#25182F;font:700 15px Arial,sans-serif;text-decoration:none;padding:13px 24px;border-radius:999px;">${label}</a></p>`;
}
