# Installation Guide

## Prerequisites

- Node.js >= 20
- pnpm (`corepack enable` will install the pinned version automatically)
- PostgreSQL 16 (or Docker, see below)
- Redis 7 (or Docker, see below) — used by both BullMQ and the API rate limiter
- A [Clerk](https://clerk.com) application (for auth)
- An [Anthropic API key](https://console.anthropic.com) (the agents use Claude by default)
- Optional, to exercise the full pipeline: an OpenAI API key (Image Agent),
  an ElevenLabs API key (Voice Agent), and an X (Twitter) OAuth access
  token for the account you want to publish to

## 1. Clone and install dependencies

```bash
git clone <this-repo>
cd Muma
pnpm install
```

## 2. Configure environment variables

```bash
cp .env.example .env
```

At minimum, fill in:

- `DATABASE_URL` — Postgres connection string
- `REDIS_URL` — Redis connection string
- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` / `CLERK_SECRET_KEY` — from your Clerk dashboard
- `ANTHROPIC_API_KEY` — powers every agent's reasoning by default
- `ENCRYPTION_KEY` — a 32-byte hex string, generate with:
  ```bash
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  ```

To exercise image/voice generation and publishing, also set
`OPENAI_API_KEY`, `ELEVENLABS_API_KEY`, and connect a social account (step
6). See [ENVIRONMENT.md](ENVIRONMENT.md) for the full reference.

## 3. Start Postgres + Redis

Option A — Docker:

```bash
docker compose -f docker/docker-compose.yml up -d postgres redis
```

Option B — your own local Postgres/Redis instances, matching the
connection strings in `.env`.

## 4. Generate the Prisma client and run migrations

```bash
pnpm db:generate
pnpm db:migrate
```

> Prisma's `generate`/`migrate` commands download a small native query
> engine binary on first run. This requires outbound network access to
> Prisma's binary mirror; if you're behind a restrictive firewall/proxy,
> allow that host or run this step somewhere with open network access.

## 5. Run the app

```bash
pnpm dev
```

This starts every app in the monorepo via Turborepo, including:

- `apps/web` — the dashboard, at http://localhost:3000
- `apps/worker` — the BullMQ worker (cron jobs + agent execution)

Sign up through the Clerk-hosted flow at `/sign-up`; a personal workspace
(Team) is created automatically on first sign-in.

## 6. Connect a social account

Muma has no public OAuth callback URL in a local/dev setup, so accounts
are connected by pasting an already-obtained OAuth access token (or bot
token, for Discord/Telegram): go to **Integrations → Connect an
account**. Only X (Twitter), Discord, Telegram, and LinkedIn have a
working publish/analytics client today; other platforms will accept
the connection but publishing will fail with a clear "not implemented
yet" error until their client is added.

## 7. Opt a team into daily automation

Go to **Settings → Automation** and set focus topics, platforms, and
posts/day. A team with no automation settings is simply excluded from the
worker's daily cron fan-out (you can still trigger every agent manually
from the AI Chat tab regardless).

## Running with Docker Compose (full stack)

```bash
docker compose -f docker/docker-compose.yml up --build
```

This builds and runs Postgres, Redis, the web app, and the worker
together. Provide a project-root `.env` file first — `docker-compose.yml`
reads it via `env_file`.

## Troubleshooting

- **"Invalid environment configuration" on boot**: `packages/config`
  validates `process.env` with zod at startup and lists exactly which
  variables are missing/invalid.
- **Prisma commands fail with a network error**: see the note in step 4 —
  the query engine binary needs a one-time download.
- **Clerk redirects loop**: confirm `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
  and `CLERK_SECRET_KEY` match the same Clerk application/environment.
- **429 "Rate limit exceeded"**: the LLM-calling routes (chat, research,
  content planning, script writer) are rate-limited per team via Redis;
  wait for the window (`RATE_LIMIT_WINDOW_MS`, default 60s) to roll over,
  or raise `RATE_LIMIT_MAX_REQUESTS`.
