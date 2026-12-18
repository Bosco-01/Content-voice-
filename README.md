# ContentVoice

Text to speech in every language and accent the ContentVoice API offers — the next version of contentvoice.maekandex.com (PRD "ContentVoice Studio", Nov 2026).

Design: Direction A "Midnight Amber" from the design canvas, built out with light and dark themes.

## What's here

One Next.js 16 app — the website plus a thin server layer (API routes in `src/app/api`, server logic in `src/lib`) — in front of the **ContentVoice backend** at `https://contentapi.lenhub.net`.

**Who owns what**

| ContentVoice backend (contentapi.lenhub.net) | This app (Postgres via Prisma + Vercel Blob) |
|---|---|
| Accounts, sign-in, password reset codes | A local user row linked by `backendId` |
| Plans, token balance, payments, ledger | Favourites, analytics events |
| Speech generation (standard voices, voice presets, uploaded voice profiles), API keys | Local rows for clips and favourites, plus stored audio files |

All backend calls go through `src/lib/cvapi.ts`, on the server only. The backend's access token sits inside our signed, httpOnly `cv_session` cookie and never reaches browser scripts. The access token lasts 24 hours; the cookie also holds the backend's 30-day, single-use refresh token, and `src/proxy.ts` swaps it for a new pair when under 2 hours are left (`src/lib/session-cookie.ts`). Admins (`cv_admin`) work the same way through `/api/admin/refresh`.

- **Landing** — hero demo, use cases, voice library with previews (four voices shown, then "View all voices"), how it works, pricing, plain-language licence. Public pages (including sign-up, log in and reset) keep the navbar and footer.
- **Sign up / log in** — email + password against the backend, with the 6-digit email verification step and resend. Password reset sends a code by email (backend), entered on `/reset`. A script typed before signing up is kept.
- **Studio** — script box (word counter; allows at least 500 words even before the backend plan limit is raised), token estimate, time estimate, "Try sample text"), language and accent selectors from the API, voice cards with samples, favourites, speed, expression styles for preset voices (natural / calm / energetic), Generate with live progress, player with a seekable waveform, download, token balance. Ctrl/Cmd+Enter generates; Space plays. The voice chooser has only a search bar and a favourites button, shows four voices first and has "View all voices".
- **Voice library** — every standard voice returned by the API (each API language and its accents), voice-shop presets when the API returns them, and a **My voice** section for recording or uploading a personal voice sample (`GET/POST /api/v1/user/voice-profile`, `DELETE /api/v1/user/voice-profiles/{id}`). The backend currently restricts uploads to paid plans, so on the Free plan the section explains that and the API's error is shown as a popup if it is called anyway. Same voice chooser cleanup as Studio (search + favourites, four voices then "View all voices").
- **Settings** — plan, token balance, token history (ledger), payments, change password, developer API key (make / turn off; shown once), theme. (The old History page/nav is removed for now; clip storage stays in the background.)
- **Plans** — when the backend has paid plans, read from the backend. Otherwise the same Free / Creator / Business cards as the landing page are shown, wired to matching backend plans for checkout when available.
- **Admin panel** — sign in at `/admin/login`; dashboard, users, plans, voice presets, payments, ledger, audit log and admins. A first-time `/admin/setup` page calls `POST /api/admin/bootstrap` when the backend has no admin accounts yet. Every admin write is passed through to the backend, so the backend remains the authority on permissions and validation.
- **Analytics** — preview played, voice selected, generate clicked, download, errors, sign-in/up, upgrade clicks → `Event` table.

## Logo

The official ContentVoice logo (ribbon wave + wordmark) is redrawn as vector geometry in `src/lib/logo.ts` and rendered by `src/components/Logo.tsx` — it ripples like a sound wave, a shine sweeps across it, it draws in on load, and it surges while audio plays.

Static files for anyone who needs the logo live in `public/brand/` (dark, light, on-aubergine and horizontal lockups, the mark alone, and an animated mark). The favicon is `src/app/icon.svg`. Regenerate all of them after changing the geometry: `npx tsx scripts/logo-assets.ts`.

## Voices

The ContentVoice backend API is the single source of truth (`src/lib/catalog.ts`):

- **Standard voices** — each language and accent pair from `GET /api/v1/voices` (`gtts.languages`), with names and options exactly as the API returns them. `GET /api/v1/gtts/options` supplies the API's default language and accent, shown as the default voice.
- **Voice presets** — presets returned by `GET /api/v1/voices` (`voice_presets`) and the user's bought presets from `GET /api/v1/user/voices`. They appear in the voice shop and studio only when the API provides them.
- **Uploaded voice profiles** — the user's own samples from `GET /api/v1/user/voice-profile` (merged with `uploaded_voices` from `GET /api/v1/user/voices`). Ready profiles are selectable in the studio (sent as `voice_profile_id` to `POST /api/v1/user/speech`); processing or failed profiles show their status and are not selectable.

There is no local seeded voice catalogue. Local `Voice` rows are created on demand only as foreign keys for clips and favourites (`src/lib/voices.ts`).

Voice samples are generated once through the backend's free preview endpoint with a service API key (`CONTENTVOICE_SAMPLE_API_KEY`, a developer key from any backend account; previews use no tokens), then stored and served from our storage. Without that key, sample buttons return 404 and show a popup.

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
3. **Audio storage** — Storage → create a **Blob** store with **Private** access and connect it to the project. This adds `BLOB_READ_WRITE_TOKEN`. (Vercel's disk doesn't persist. Without Blob, clips still play and download, but nothing is stored locally. Step-by-step guide: [VERCEL-BLOB-SETUP.md](VERCEL-BLOB-SETUP.md).)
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
- Backend (2026-12-18): the Free plan currently returns `max_words_per_request: 50` and rejects longer scripts with `413 "Your plan allows at most 50 words per request"` (previews also enforce this). The Studio UI and `/api/generate` now allow 500 words per script, so the backend plan limit needs raising to 500 for longer scripts to generate.
- Backend (2026-12-18): voice profile uploads are paid-plan only (`403 "Voice uploads are available on paid plans only"` on the Free plan), so the My voice controls are hidden on the Free plan and the backend error appears as a popup if reached. The public API-key endpoint variants (`/api/v1/speech`, `/api/v1/gtts/speech`, `/api/v1/voice-profile`) are the same operations as the signed-in `/api/v1/user/*` routes; this app uses the signed-in routes, while sample generation uses an API key through the shared client.
- Backend (2026-12-14): creating a voice preset returns 400 "Unable to save the voice preset", so the voice shop stays hidden (it shows only when presets exist). Standard-voice speeds other than Normal/Slow return 503 "requires FFmpeg and an MP3 encoder"; Studio explains this to the user. The shop reply has no schema yet, so `src/lib/catalog.ts` reads it tolerantly. Check it once real data exists.
- Audio editor: `/studio/edit?engine=gtts|clone` serves the backend's Audio Lab from this site and passes its calls through `/api/editor/*`, so the user's token never reaches the browser. It edits the user's latest clip for 20 minutes after generation.
- Marketing prices on `/pricing` (`src/lib/plans.ts`) are a guide; the signed-in Plans page shows the backend's real plans when paid plans exist, otherwise the same guide cards as the landing page.
- Logo replacement is pending the new ContentVoice logo asset from the user (`src/components/Logo.tsx`, `src/lib/logo.ts`, `public/brand/`).
- Yorùbá and Igbo once the backend enables them (`GET /api/v1/voices` → `languages`).
- Legal review of `/licence`, including consent wording for voice presets.
## Placeholders to decide

- Prices and allowances (`src/lib/plans.ts`) — the PRD leaves them to a pricing decision.
- ElevenLabs voice ids for the Yorùbá/Hausa voices; native-speaker review of the Yorùbá and Hausa sample lines.
- Legal review of `/licence`.
