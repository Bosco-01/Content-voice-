# ContentVoice

Text to speech with Nigerian, Yorùbá and Hausa voices — the next version of contentvoice.maekandex.com (PRD "ContentVoice Studio", Nov 2026).

Design: Direction A "Midnight Amber" from the design canvas, built out with light and dark themes.

## What's here

One Next.js 16 app — the website **and** its backend (API routes in `src/app/api`, server logic in `src/lib`) — with Postgres via Prisma and audio in Vercel Blob (or a local folder).

- **Landing** — hero demo that plays with no input (word-by-word highlight), use cases, voice library with previews, how it works, pricing, plain-language licence.
- **Sign up / log in** — email + password, or phone + SMS code (Lenhub). Password reset by email. A script typed before signing up is kept.
- **Studio** — script box (20,000 chars, counter, time estimate, "Try sample text", pause markers on paid plans), voice cards with samples, favourites, filters (language/accent, gender, age, style, search) in a bottom sheet on phones, speed slider, style presets (paid), Generate with live progress, in-page player with a seekable waveform drawn from the real audio, MP3 download (WAV on paid plans), allowance beside Generate. Ctrl/Cmd+Enter generates; Space plays.
- **Voice library**, **History** (paid; replay, re-download, reuse script, delete, search), **Account** (plan, renewal date, cancel/undo, receipts, theme).
- **Pricing** — Free / Creator (monthly or annual, Nomba checkout) / Business (contact). Plans don't auto-renew; a daily job emails a reminder 3 days before the end.
- **Analytics** — preview played, voice selected, generate clicked, download, errors, sign-in/up, upgrade clicks → `Event` table.

## Logo

The official ContentVoice logo (ribbon wave + wordmark) is redrawn as vector geometry in `src/lib/logo.ts` and rendered by `src/components/Logo.tsx` — it ripples like a sound wave, a shine sweeps across it, it draws in on load, and it surges while audio plays.

Static files for anyone who needs the logo live in `public/brand/` (dark, light, on-aubergine and horizontal lockups, the mark alone, and an animated mark). The favicon is `src/app/icon.svg`. Regenerate all of them after changing the geometry: `npx tsx scripts/logo-assets.ts`.

## Voice engines

Each voice row names its engine (`azure` | `elevenlabs`) and the provider's voice id.

| Engine | Voices | Keys |
|---|---|---|
| Azure Speech | Nigerian English (en-NG Ezinne/Abeo), British, American, South African, French | `AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION` |
| ElevenLabs | Yorùbá, Hausa, accented English, premium voices | `ELEVENLABS_API_KEY` + `ELEVENLABS_VOICE_MAP` (`{"kemi":"<id>",…}`) |
| Demo | Everything, when keys are missing in development | none |

The **demo engine** is not speech: it synthesises a babble that follows the script's rhythm, so the whole product can be used before keys exist. The studio shows a banner and clips carry a "Demo engine" badge while it's in use. In production a voice without keys shows "Coming soon" and can't be generated.

Speed, styles, `[pause]` / `[long pause]`, chunking of long scripts, loudness normalisation, MP3/WAV encoding and the waveform all happen on our side, so they behave the same with any engine. Neither real engine has been tested against a live key yet — check the first real generations by ear.

## Run locally

```bash
cd contentvoice
cp .env.example .env      # set DATABASE_URL and AUTH_SECRET at least
npm install
npx prisma migrate deploy # applies prisma/migrations
npm run db:seed           # 20 voices
npm run dev               # http://localhost:3004
```

Without Lenhub keys, SMS codes and reset links print in the server log (`[sms:dev]`, `[email:dev]`). With `PAYMENTS_MOCK="true"` (dev only), checkout activates the plan instantly.

## Deploy on Vercel

1. **Import the repo** in Vercel (framework: Next.js, root: the repo root). No build settings to change: Vercel runs `npm run vercel-build`, which generates Prisma, applies migrations, upserts the voice catalogue, then builds.
2. **Database (required before the first deploy)** — Storage → create/connect Postgres (Neon works). The integration's variables are picked up automatically (`DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `POSTGRES_URL_NON_POOLING`, `POSTGRES_PRISMA_URL`, `POSTGRES_URL`); migrations use the unpooled one. Or add `DATABASE_URL` yourself under Settings → Environment Variables (Production + Preview). Without a database the build stops with a message saying exactly that.
3. **Audio storage** — Storage → create a **Blob** store with **Private** access and connect it to the project. This adds `BLOB_READ_WRITE_TOKEN`. (Vercel's disk doesn't persist; without Blob, generation fails with a clear error.)
4. **Environment variables** (Production + Preview):
   - `AUTH_SECRET` — 32+ random characters (`openssl rand -base64 32`)
   - `CRON_SECRET` — random string; Vercel Cron sends it automatically
   - `SITE_URL` — e.g. `https://contentvoice.maekandex.com` (optional; defaults to the production domain)
   - Voice engines: `AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION`, `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_MAP`
   - No voice keys yet? Set `TTS_PROVIDER=mock` to try the whole app with the demo engine.
   - Email/SMS: `LENHUB_API_BASE`, `LENHUB_CLIENT_ID`, `LENHUB_API_KEY`, `LENHUB_SENDER_ID`, `LENHUB_SMS_SENDER_ID`
   - Payments: `NOMBA_BASE_URL`, `NOMBA_ACCOUNT_ID`, `NOMBA_CLIENT_ID`, `NOMBA_PRIVATE_KEY`
5. **Deploy.** The daily clean-up / renewal-reminder job is scheduled in `vercel.json` (06:00 UTC).

Notes for Vercel:
- **Nomba allow-lists server IPs.** Vercel functions don't have fixed outbound IPs on most plans, so checkout may be refused ("unknown source") until Nomba allows Vercel's egress (Vercel Static IPs on Pro/Enterprise) or payments go through a fixed-IP proxy. Everything else works without it.
- Generation is allowed up to 300 s per request (`maxDuration`), within Fluid compute limits.
- Rate limits are in-memory, per function instance — fine to start; move to Redis/KV if abuse shows up.

## Deploy with Docker (Coolify)

Dockerfile build. Set the env vars from `.env.example`, mount a volume at `/data` (audio + samples), and add a daily scheduled task:
`curl -fsS "https://<site>/api/cron/cleanup?key=$CRON_SECRET"`. The container runs `prisma migrate deploy` on start; run `npm run db:seed` once.

## Placeholders to decide

- Prices and allowances (`src/lib/plans.ts`) — the PRD leaves them to a pricing decision.
- ElevenLabs voice ids for the Yorùbá/Hausa voices; native-speaker review of the Yorùbá and Hausa sample lines.
- Legal review of `/licence`.
