# Environment Variables

Validated at startup by `packages/config/src/env.ts` (zod). Invalid or
missing required variables throw a single aggregated error listing every
problem, rather than failing confusingly deep inside an agent or route.

Copy `.env.example` to `.env` and fill in at least the "Required" rows
below; everything else unlocks an optional feature/provider and is safe
to leave blank until you need it.

## Required

| Variable | Notes |
| --- | --- |
| `DATABASE_URL` | Postgres connection string |
| `REDIS_URL` | Redis connection string — used by BullMQ (apps/worker) and the API rate limiter (apps/web) |
| `ENCRYPTION_KEY` | 32-byte hex string; required in `NODE_ENV=production`, used to encrypt stored integration credentials and social account OAuth tokens. Generate with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |

## Auth (Clerk)

| Variable | Notes |
| --- | --- |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | From your Clerk application |
| `CLERK_SECRET_KEY` | From your Clerk application |
| `CLERK_WEBHOOK_SECRET` | Only needed once Clerk webhooks are wired up |

## AI providers

| Variable | Used by |
| --- | --- |
| `ANTHROPIC_API_KEY` | Default provider for every agent (Research, Content Planning, Script Writer, Chat Assistant) |
| `OPENAI_API_KEY` | Powers the Image Agent (DALL-E 3); also available as an LLM via `getLLMProvider("openai")` |
| `GOOGLE_GEMINI_API_KEY` | Available via `getLLMProvider("gemini")` |
| `LOCAL_LLM_BASE_URL` | Optional Ollama-compatible endpoint for local model support (not yet wired to a provider class) |

## Image / video / voice generation

| Variable | Used by |
| --- | --- |
| `OPENAI_API_KEY` | Image Agent (DALL-E 3) |
| `ELEVENLABS_API_KEY` | Voice Agent (text-to-speech) |
| `STABILITY_API_KEY`, `FLUX_API_KEY` | Reserved — no provider class yet, ImageAgent only supports OpenAI so far |
| `HIGGSFIELD_API_KEY`, `RUNWAY_API_KEY`, `KLING_API_KEY`, `PIKA_API_KEY`, `GOOGLE_VEO_API_KEY` | Reserved — no Video Agent yet |
| `CARTESIA_API_KEY` | Reserved — no provider class yet, VoiceAgent only supports ElevenLabs so far |

## Social platforms

Per-account publish credentials (OAuth access tokens) are stored encrypted
on `SocialAccount`, not as environment variables — connect an account via
Integrations → Connect an account (pastes a token you've already
obtained). The variables below are reserved for *app-level* OAuth client
credentials that would power a real "Connect with X/YouTube/..." redirect
flow, which isn't built yet (no public callback URL in this environment):

`YOUTUBE_CLIENT_ID`/`YOUTUBE_CLIENT_SECRET`, `META_APP_ID`/`META_APP_SECRET`
(Instagram/Facebook/Threads), `TIKTOK_CLIENT_KEY`/`TIKTOK_CLIENT_SECRET`,
`X_API_KEY`/`X_API_SECRET`/`X_BEARER_TOKEN`,
`LINKEDIN_CLIENT_ID`/`LINKEDIN_CLIENT_SECRET`,
`PINTEREST_APP_ID`/`PINTEREST_APP_SECRET`, `TELEGRAM_BOT_TOKEN`,
`DISCORD_BOT_TOKEN`, `WHATSAPP_ACCESS_TOKEN`.

Only the X (Twitter), Discord, Telegram, and LinkedIn clients
(`packages/integrations/src/platforms/{x,discord,telegram,linkedin}.ts`)
are implemented so far — all four use the per-account credentials
pasted via Integrations (an access token for X, a bot token +
channel/chat ID for Discord/Telegram, an access token + author URN for
LinkedIn), not the app-level
`X_API_KEY`/`X_API_SECRET`/`DISCORD_BOT_TOKEN`/`TELEGRAM_BOT_TOKEN`/`LINKEDIN_CLIENT_ID`/`LINKEDIN_CLIENT_SECRET`
variables above (those would only be needed for a future OAuth
connect/media-upload flow). Telegram's Bot API doesn't expose
view/reaction counts for channel posts, so its `fetchMetrics` honestly
reports 0s rather than fabricating engagement data. LinkedIn's real
engagement counts require the Community Management API, a separate
partner-approved product — `fetchMetrics` calls the real endpoint and
surfaces LinkedIn's own permission error if the connected token isn't
authorized for it.

`TELEGRAM_BOT_TOKEN` above is also read directly by the Notification
Agent's daily report (paired with `NOTIFICATION_TELEGRAM_CHAT_ID`) — a
separate concern from the per-account Telegram *publishing* credential,
which is pasted via Integrations and stored encrypted on
`SocialAccount`, not read from this env var. The Notification Agent's
Discord channel uses `NOTIFICATION_DISCORD_WEBHOOK_URL` (a webhook)
instead of `DISCORD_BOT_TOKEN`, which is currently unused by any
implemented code — reserved for a future bot-installation/connect flow.

## Storage

| Variable | Notes |
| --- | --- |
| `STORAGE_DRIVER` | `local` (default, writes to `apps/web/storage`) or `s3` |
| `S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Required when `STORAGE_DRIVER=s3` |
| `GOOGLE_DRIVE_CLIENT_ID`/`SECRET`, `DROPBOX_APP_KEY`/`SECRET` | Reserved for the Google Drive/Dropbox export integrations (not built) |

## Notifications

Used by the Notification Agent's daily report (only channels with their
variables set are attempted; each successful send is recorded as a
`Notification` row):

| Variable | Channel |
| --- | --- |
| `SMTP_HOST`, `SMTP_PORT` (default 587), `SMTP_USER`, `SMTP_PASSWORD`, `NOTIFICATION_EMAIL_FROM` | Email (nodemailer), sent to every team member's email |
| `TELEGRAM_BOT_TOKEN`, `NOTIFICATION_TELEGRAM_CHAT_ID` | Telegram (`sendMessage` API) |
| `NOTIFICATION_DISCORD_WEBHOOK_URL` | Discord (webhook POST) |

## Rate limiting

| Variable | Default | Notes |
| --- | --- | --- |
| `RATE_LIMIT_WINDOW_MS` | `60000` | Fixed window size for the Redis-backed limiter in `apps/web/lib/rate-limit.ts` |
| `RATE_LIMIT_MAX_REQUESTS` | `100` | Max requests per team per window on chat + the three `/api/agents/*` routes |

## Misc

| Variable | Default | Notes |
| --- | --- | --- |
| `NODE_ENV` | `development` | `development` \| `test` \| `production` |
| `APP_URL` | `http://localhost:3000` | Used to build absolute URLs (e.g. local storage file links) |
| `LOG_LEVEL` | `info` | pino log level |
