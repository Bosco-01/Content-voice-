import "server-only";

/**
 * Nomba checkout, the pattern proven on Navo and Legal Tips:
 *   token (client credentials) → POST checkout/order → user pays on checkoutLink →
 *   callback → GET checkout/transaction to confirm.
 * Only transactionDetails.status === "PAYMENT SUCCESSFUL" counts as paid.
 */
type Token = { accessToken: string; expiresAt: number };
let cached: Token | null = null;
let inflight: Promise<Token> | null = null;

const base = () => {
  const b = process.env.NOMBA_BASE_URL || "https://api.nomba.com/v1/";
  return b.endsWith("/") ? b : b + "/";
};

export const nombaConfigured = () =>
  !!(process.env.NOMBA_ACCOUNT_ID && process.env.NOMBA_CLIENT_ID && process.env.NOMBA_PRIVATE_KEY);

async function fetchToken(): Promise<Token> {
  const res = await fetch(`${base()}auth/token/issue`, {
    method: "POST",
    headers: { accountId: process.env.NOMBA_ACCOUNT_ID!, "Content-Type": "application/json" },
    body: JSON.stringify({
      grant_type: "client_credentials",
      client_id: process.env.NOMBA_CLIENT_ID,
      client_secret: process.env.NOMBA_PRIVATE_KEY,
    }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Nomba token ${res.status}: ${text}`);
  const data = JSON.parse(text)?.data;
  if (!data?.access_token || !data?.expiresAt) throw new Error("Nomba token response missing fields");
  return { accessToken: data.access_token, expiresAt: new Date(data.expiresAt).getTime() };
}

async function token(): Promise<string> {
  if (cached && cached.expiresAt - Date.now() > 60_000) return cached.accessToken;
  inflight ??= fetchToken().finally(() => (inflight = null));
  cached = await inflight;
  return cached.accessToken;
}

async function headers() {
  return {
    accountId: process.env.NOMBA_ACCOUNT_ID!,
    Authorization: `Bearer ${await token()}`,
    "Content-Type": "application/json",
  };
}

export async function createCheckout(input: {
  orderReference: string;
  amountKobo: number;
  email: string;
  customerId: string;
  callbackUrl: string;
}): Promise<string> {
  const res = await fetch(`${base()}checkout/order`, {
    method: "POST",
    headers: await headers(),
    body: JSON.stringify({
      order: {
        orderReference: input.orderReference,
        callbackUrl: input.callbackUrl,
        customerEmail: input.email,
        amount: input.amountKobo / 100,
        currency: "NGN",
        customerId: input.customerId,
      },
      meta: { paymentType: "SUBSCRIPTION" },
      tokenizeCard: false,
    }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Nomba checkout ${res.status}: ${text}`);
  const link = JSON.parse(text)?.data?.checkoutLink;
  if (!link) throw new Error("Nomba checkout response has no checkoutLink");
  return link;
}

export async function lookupCheckout(orderReference: string) {
  const url = new URL(`${base()}checkout/transaction`);
  url.searchParams.set("idType", "ORDER_REFERENCE");
  url.searchParams.set("id", orderReference);
  const res = await fetch(url, { headers: await headers() });
  const text = await res.text();
  if (!res.ok) throw new Error(`Nomba lookup ${res.status}: ${text}`);
  const data = JSON.parse(text)?.data;
  const status: string | undefined = data?.transactionDetails?.status;
  return {
    paid: status === "PAYMENT SUCCESSFUL",
    failed: status === "FAILED PAYMENT",
    amount: data?.order?.amount ?? data?.transactionDetails?.amount,
    raw: data ?? null,
  };
}
