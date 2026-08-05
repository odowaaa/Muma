# Architecture

Muma is an autonomous AI social media operations platform, built as a
TypeScript monorepo (pnpm workspaces + Turborepo). It is designed to run as
an "AI employee": researching trends, planning content, writing scripts,
generating media, scheduling and publishing posts, tracking analytics, and
learning from performance — every day, with minimal human intervention.

## Monorepo layout

```
Muma/
├── apps/
│   ├── web/                # Next.js 14 (App Router) dashboard + REST API routes + Clerk auth
│   └── worker/              # Node.js background worker: BullMQ queues + cron scheduler
├── packages/
│   ├── database/            # Prisma schema, migrations, typed client
│   ├── config/               # Environment validation (zod), logger (pino), constants
│   ├── types/                 # Shared TypeScript types/DTOs used by web + worker
│   ├── integrations/          # Thin, typed clients for AI + social platform APIs
│   └── agents/                 # AI agent implementations (research, planning, scripts, ...)
├── docker/                   # Dockerfiles + docker-compose for local/dev/prod
├── docs/                      # Architecture, API, installation, deployment docs
└── package.json               # Workspace root
```

## Why this shape

- **Two runtime apps, shared packages.** The dashboard (`apps/web`) needs to
  respond to HTTP requests quickly; agent work (research, generation,
  publishing) is long-running and scheduled, so it lives in a dedicated
  `apps/worker` process driven by BullMQ + cron. Both import the same
  `packages/agents`, `packages/database`, and `packages/integrations` code,
  so business logic is never duplicated between "trigger from UI" and
  "run on a schedule."
- **`packages/database` is the single source of truth for the schema.**
  Prisma models cover users/teams, connected social accounts, research
  findings, content calendar items, generated assets, scheduled posts,
  analytics snapshots, agent run logs, notifications, integrations
  (encrypted credentials), and audit logs.
- **`packages/agents` is provider-agnostic.** Each agent is a plain class
  with a `run(input): Promise<output>` method. Agents call into
  `packages/integrations` for LLM/image/video/voice/platform calls, so
  swapping Claude for Gemini, or adding a new platform, never touches
  agent orchestration logic.
- **Everything is queued.** Cron jobs (daily research, weekly analytics,
  monthly reports, etc.) enqueue BullMQ jobs; the worker process consumes
  them. This gives retries, backoff, concurrency control, and observability
  for free, and lets the dashboard trigger the exact same jobs on demand
  (e.g. "Generate five YouTube Shorts" from the AI chat assistant).

## Request/data flow

1. **Research Agent** runs on a daily cron → calls LLM + (optionally) search
   APIs → writes `ResearchFinding` rows.
2. **Content Planning Agent** reads recent `ResearchFinding`s → produces
   `ContentPlanItem`s (calendar entries with category, platform, status).
3. **Script Writer Agent** turns a `ContentPlanItem` into a `ContentAsset`
   (script/caption text) sized for the target platform.
4. **Image/Video/Voice Agents** turn assets into media files, stored via a
   `StorageProvider` abstraction (local disk in dev, S3-compatible in prod).
5. **Scheduling Agent** assigns a `ScheduledPost` a publish time (best-time
   heuristic, overridable) and enqueues a publish job.
6. **Publishing** happens via per-platform clients in
   `packages/integrations/platforms/*`, each implementing a common
   `SocialPlatformClient` interface (`publish`, `fetchMetrics`,
   `replyToComment`).
7. **Analytics Agent** polls platform APIs on a schedule, writes
   `AnalyticsSnapshot` rows.
8. **Learning Agent** aggregates `AnalyticsSnapshot` + `ContentAsset` data to
   score topics/hashtags/times/thumbnails, feeding back into the Content
   Planning Agent's prompts, and writes `PerformanceInsight` rows.
9. **Notification Agent** summarizes a day's activity and sends it over
   email/Telegram/Discord.

## Delivery plan (incremental, matches commit history)

1. Monorepo scaffold, tooling, env validation, Docker Compose.
2. Prisma schema + database package.
3. Auth (Clerk) wired into `apps/web`.
4. Dashboard shell: layout, navigation, dark mode, all top-level routes.
5. Research Agent (real Claude API calls) end-to-end: worker job + API
   trigger + dashboard view.
6. Content Planning + Script Writer agents.
7. Scheduling + BullMQ queues + cron definitions.
8. Social platform integration clients (X/Twitter, Discord, Telegram, LinkedIn; YouTube next).
9. Image Agent (OpenAI Images + Stability/Flux) + Voice Agent (ElevenLabs).
10. Analytics ingestion + dashboard charts + Learning Agent.
11. Notification Agent (email/Telegram/Discord daily reports).
12. AI Chat Assistant.
13. Security hardening (RBAC, API key encryption, rate limiting, audit log).

Each stage lands as its own commit (or set of commits) and is buildable/
runnable on its own; later stages extend rather than rewrite earlier ones.

## Known scope boundaries

Some capabilities described in the product brief require live, per-user
OAuth credentials or paid third-party accounts that don't exist in this
development environment (e.g. connecting a real YouTube/TikTok/Instagram
account, or calling Higgsfield/Runway/Veo/Kling/Pika video generation).
For those, this codebase provides the real, working integration contract
and at least one fully-implemented reference provider per category (LLM:
Claude/OpenAI/Gemini; image: OpenAI Images; voice: ElevenLabs; platform
publishing: X/Twitter, Discord, Telegram, LinkedIn) so the remaining providers are a matter of adding
credentials and a thin client against the same interface, not redesigning
anything.
