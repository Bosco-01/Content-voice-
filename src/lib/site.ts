/**
 * Public base URL for links in emails and payment callbacks.
 * SITE_URL wins; on Vercel it falls back to the project's production domain, then the deployment URL.
 */
export function siteUrl(): string {
  const explicit = process.env.SITE_URL?.replace(/\/+$/, "");
  if (explicit) return explicit;
  const prod = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (prod) return `https://${prod}`;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return "http://localhost:3004";
}
