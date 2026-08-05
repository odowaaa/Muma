# Muma

An autonomous AI social media automation platform — an AI "employee" that
researches trends, plans a content calendar, writes platform-optimized
scripts and captions, generates images and voiceovers, schedules and
publishes posts, tracks analytics, learns from performance, and sends daily
reports, every day, with minimal human intervention.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the system design and
delivery plan, [docs/INSTALLATION.md](docs/INSTALLATION.md) to run it
locally, [docs/API.md](docs/API.md) for the HTTP API, and
[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for shipping it.

## What's implemented

- **Monorepo**: pnpm workspaces + Turborepo, shared TypeScript config,
  Docker Compose (Postgres + Redis + web + worker).
- **Database**: a full Prisma schema (`packages/database`) covering teams/
  RBAC, connected social accounts, encrypted integration credentials,
  research findings, content planning, generated assets/media, scheduling,
  analytics, learning insights, agent run logs, chat, notifications, and
  audit logs.
- **AI agents** (`packages/agents`), each a real, working implementation:
  - **Research** — discovers trending topics, viral news, competitor
    moves, Reddit discussions, hashtags, and keywords (Claude).
  - **Content Planning** — turns research into a dated, categorized,
    per-platform content calendar (Claude).
  - **Script Writer** — writes platform-optimized scripts/captions with
    hashtags for a calendar item (Claude).
  - **Image** — generates thumbnails/feed posts/carousels/infographics/
    quote cards sized per platform (OpenAI Images / DALL-E 3).
  - **Voice** — generates voiceovers from a script (ElevenLabs).
  - **Scheduling** — assigns a content asset the next best posting slot
    per platform.
  - **Publishing** — publishes a scheduled post via the platform's client
    and records the result.
  - **Analytics** — polls platform metrics for published posts.
  - **Learning** — deterministically aggregates analytics into
    best-topic/best-time/best-hashtag/best-platform insights (no
    hallucinated numbers — it declines to report until there's enough
    data).
  - **Notification** — composes and sends a daily report over whichever
    of email/Telegram/Discord are configured.
- **Integrations** (`packages/integrations`): provider-agnostic LLM
  interface (Claude/OpenAI/Gemini), image (OpenAI) and voice (ElevenLabs)
  providers, local/S3 storage, and a `SocialPlatformClient` contract with
  real X (Twitter), Discord, Telegram, and LinkedIn implementations.
- **Dashboard** (`apps/web`): Next.js App Router app with Clerk auth, dark
  mode, and pages for Home, Calendar, Scheduler, AI Chat, Projects,
  Analytics, Automation, Team, Integrations, and Settings — all reading
  real data from Postgres.
- **AI Chat Assistant**: a Claude tool-use loop that can trigger every
  agent above and query the database from natural-language requests like
  "research trending AI topics," "create a thumbnail," or "schedule this
  for tomorrow."
- **Social account connection**: paste an OAuth access token to connect an
  account (encrypted at rest) — there's no public callback URL in this dev
  environment for a full OAuth redirect flow yet.
- **Worker** (`apps/worker`): BullMQ queues with cron orchestrators for
  every agent (daily research, daily content planning + auto-drafted
  scripts, analytics polling every 6h, daily learning, and daily/weekly/
  monthly notification reports — the weekly/monthly ones include a
  growth comparison against the prior period), all gated on a team's
  automation settings (Settings page). Scheduling cascades into a
  delayed Publishing job timed to the chosen slot.
- **Security**: zod env validation that fails fast at boot, AES-256-GCM
  encryption for stored credentials, Redis-backed rate limiting on every
  LLM-calling route, and an audit log of sensitive account/workspace
  changes (visible on the Settings page).

## What's next

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — the main remaining gaps
are: publishing clients for platforms beyond X/Discord/Telegram/LinkedIn
(YouTube, TikTok, Instagram, etc.), a real OAuth connect flow (needs a
public callback URL), video generation, and SEO/competitor reporting
(there's no dedicated agent or third-party data source for these —
weekly/monthly performance and growth reports are already implemented).

## Tech stack

Next.js, React, TypeScript, Tailwind CSS, hand-rolled shadcn-style UI
components, Node.js, PostgreSQL, Prisma, Redis, BullMQ, Docker, Clerk,
Claude/OpenAI/Gemini APIs, OpenAI Images, ElevenLabs.

## Quick start

```bash
pnpm install
cp .env.example .env   # fill in DATABASE_URL, REDIS_URL, CLERK_*, ANTHROPIC_API_KEY at minimum
pnpm db:generate
pnpm db:migrate
pnpm dev
```

See [docs/INSTALLATION.md](docs/INSTALLATION.md) for full setup including
Docker Compose.

## Scripts

| Command | Description |
| --- | --- |
| `pnpm dev` | Run all apps in dev mode (via Turborepo) |
| `pnpm build` | Build all apps/packages |
| `pnpm lint` / `pnpm typecheck` / `pnpm test` | Quality checks across the monorepo |
| `pnpm db:generate` | Generate the Prisma client |
| `pnpm db:migrate` | Run Prisma migrations in dev |
| `pnpm db:studio` | Open Prisma Studio |

## License

MIT — see [LICENSE](LICENSE).
