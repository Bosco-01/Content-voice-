# ContentVoice

Text to speech in every language and accent the ContentVoice API offers — the next version of contentvoice.maekandex.com (PRD "ContentVoice Studio", Nov 2026).

Design: Direction A "Midnight Amber" from the design canvas, built out with light and dark themes.

## What's here

One Next.js 16 app — the website plus a thin server layer (API routes in `src/app/api`, server logic in `src/lib`) — in front of the **ContentVoice backend** at `https://contentapi.lenhub.net`.

**Who owns what**

| ContentVoice backend (contentapi.lenhub.net) | This app (Postgres via Prisma + Vercel Blob) |
|---|---|
| Accounts, sign-in, password reset codes | A local user row linked by `backendId` |
| Plans, token balance, payments, ledger | Clip history, favourites, analytics events |
| Speech generation (standard voices, voice presets), API keys | Local rows for clip history and favourites, plus stored audio files |

All backend calls go through `src/lib/cvapi.ts`, on the server only. The backend's access token sits inside our signed, httpOnly `cv_session` cookie and never reaches browser scripts. The access token lasts 24 hours; the cookie also holds the backend's 30-day, single-use refresh token, and `src/proxy.ts` swaps it for a new pair when under 2 hours are left (`src/lib/session-cookie.ts`). Admins (`cv_admin`) work the same way through `/api/admin/refresh`.

- **Landing** — hero demo, use cases, voice library with previews, how it works, pricing, plain-language licence.
- **Sign up / log in** — email + password against the backend. Password reset sends a code by email (backend), entered on `/reset`. A script typed before signing up is kept.
- **Studio** — script box (word counter against the plan's per-generation limit, token estimate, time estimate, "Try sample text"), language and accent selectors from the API, voice cards with samples, favourites, speed, expression styles for preset voices (natural / calm / energetic), Generate with live progress, player with a seekable waveform, download, token balance. Ctrl/Cmd+Enter generates; Space plays.
- **Voice library** — every standard voice returned by the API (each API language and its accents), plus voice-shop presets when the API returns them.
- **History** (paid; replay, re-download, reuse script, delete, search). **Settings** — plan, token balance, token history (ledger), payments, change password, developer API key (make / turn off; shown once), theme.
- **Plans** — read from the backend. The backend only offers its **demo** checkout today, so choosing a paid plan completes immediately; when a real payment provider is added and the backend returns a checkout URL, the browser goes there instead.
- **Analytics** — preview played, voice selected, generate clicked, download, errors, sign-in/up, upgrade clicks → `Event` table.

## Logo

The official ContentVoice logo (ribbon wave + wordmark) is redrawn as vector geometry in `src/lib/logo.ts` and rendered by `src/components/Logo.tsx` — it ripples like a sound wave, a shine sweeps across it, it draws in on load, and it surges while audio plays.

Static files for anyone who needs the logo live in `public/brand/` (dark, light, on-aubergine and horizontal lockups, the mark alone, and an animated mark). The favicon is `src/app/icon.svg`. Regenerate all of them after changing the geometry: `npx tsx scripts/logo-assets.ts`.

## Voices

The ContentVoice backend API is the single source of truth (`src/lib/catalog.ts`):

- **Standard voices** — each language and accent pair from `GET /api/v1/voices` (`gtts.languages`), with names and options exactly as the API returns them. `GET /api/v1/gtts/options` supplies the API's default language and accent, shown as the default voice.
- **Voice presets** — presets returned by `GET /api/v1/voices` (`voice_presets`) and the user's bought presets from `GET /api/v1/user/voices`. They appear in the voice shop and studio only when the API provides them.

There is no local seeded voice catalogue and no personal voice recording flow. Local `Voice` rows are created on demand only as foreign keys for clip history and favourites (`src/lib/voices.ts`).

Voice samples are generated once through the backend with a service API key (`CONTENTVOICE_SAMPLE_API_KEY`, a developer key from any backend account with tokens), then stored and served from our storage. Without that key, sample buttons return 404.

Generation stores whatever the backend sends (MP3 from standard voices, WAV from preset voices). The waveform comes from the real audio (WAV samples, or MP3 frame data). Duration comes from the file.

## Run locally

```bash
cd contentvoice
cp .env.example .env      # set DATABASE_URL and AUTH_SECRET at least
npm install
npx prisma migrate deploy # applies prisma/migrations
npm run dev               # http://localhost:3004
```

Sign-in, reset emails, plans and generation all come from the backend, so a local run needs internet access to `CONTENTVOICE_API_URL`.

## Deploy on Vercel

1. **Import the repo** in Vercel (framework: Next.js, root: the repo root). No build settings to change: Vercel runs `npm run vercel-build`, which generates Prisma, applies migrations, then builds.
2. **Database (required before the first deploy)** — Storage → create/connect Postgres (Neon works). The integration's variables are picked up automatically (`DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `POSTGRES_URL_NON_POOLING`, `POSTGRES_PRISMA_URL`, `POSTGRES_URL`); migrations use the unpooled one. Or add `DATABASE_URL` yourself under Settings → Environment Variables (Production + Preview). Without a database the build stops with a message saying exactly that.
3. **Audio storage** — Storage → create a **Blob** store with **Private** access and connect it to the project. This adds `BLOB_READ_WRITE_TOKEN`. (Vercel's disk doesn't persist. Without Blob, clips still play and download, but nothing is saved to History. Step-by-step guide: [VERCEL-BLOB-SETUP.md](VERCEL-BLOB-SETUP.md).)
4. **Environment variables** (Production + Preview):
   - `AUTH_SECRET` — 32+ random characters (`openssl rand -base64 32`)
   - `CRON_SECRET` — random string; Vercel Cron sends it automatically
   - `SITE_URL` — e.g. `https://contentvoice.maekandex.com` (optional; defaults to the production domain)
   - `CONTENTVOICE_API_URL` — backend address (default `https://contentapi.lenhub.net`)
   - `CONTENTVOICE_SAMPLE_API_KEY` — developer API key used to make voice samples (optional; without it, samples are off)
5. **Deploy.** The daily job that deletes expired audio is scheduled in `vercel.json` (06:00 UTC).

Notes for Vercel:
- Generation is allowed up to 300 s per request (`maxDuration`), within Fluid compute limits.
- Rate limits are in-memory, per function instance — fine to start; move to Redis/KV if abuse shows up.

## Deploy with Docker (Coolify)

Dockerfile build. Set the env vars from `.env.example`, mount a volume at `/data` (audio + samples), and add a daily scheduled task:
`curl -fsS "https://<site>/api/cron/cleanup?key=$CRON_SECRET"`. The container runs `prisma migrate deploy` on start.

## Open items

- Backend: every admin write (user status, tokens, plan change, API-key revoke, new plan) returns 500 as of 2026-12-12, and the audit log is empty; the panel shows the error and is ready once that's fixed.
- Backend (2026-12-14): creating a voice preset returns 400 "Unable to save the voice preset", so the voice shop stays hidden (it shows only when presets exist). Standard-voice speeds other than Normal/Slow return 503 "requires FFmpeg and an MP3 encoder"; Studio explains this to the user. The shop reply has no schema yet, so `src/lib/catalog.ts` reads it tolerantly. Check it once real data exists.
- Audio editor: `/studio/edit?engine=gtts|clone` serves the backend's Audio Lab from this site and passes its calls through `/api/editor/*`, so the user's token never reaches the browser. It edits the user's latest clip for 20 minutes after generation.
- Marketing prices on `/pricing` (`src/lib/plans.ts`) are a guide; the signed-in Plans page shows the backend's real plans.
- Yorùbá and Igbo once the backend enables them (`GET /api/v1/voices` → `languages`).
- Legal review of `/licence`, including consent wording for voice presets.
## Placeholders to decide

- Prices and allowances (`src/lib/plans.ts`) — the PRD leaves them to a pricing decision.
- ElevenLabs voice ids for the Yorùbá/Hausa voices; native-speaker review of the Yorùbá and Hausa sample lines.
- Legal review of `/licence`.
