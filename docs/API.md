# API Reference

All routes live under `apps/web/app/api` (Next.js Route Handlers) and
require a signed-in Clerk session — requests are authenticated via the
Clerk session cookie and scoped to the caller's team
(`lib/current-team.ts` resolves/creates a personal team on first
sign-in). There is currently no separate API-key auth mechanism for
external/programmatic clients.

All responses are JSON. Errors are `{ "error": string | object }` with a
non-2xx status code. LLM-calling routes (chat, and the three `/api/agents/*`
routes below) are rate-limited per team via Redis (`RATE_LIMIT_WINDOW_MS` /
`RATE_LIMIT_MAX_REQUESTS`, see docs/ENVIRONMENT.md) and return `429` with a
`Retry-After` header once exceeded.

The Image, Voice, and Scheduling agents don't have dedicated REST routes
yet — trigger them via `POST /api/chat` (see below), which can call any
agent through Claude's tool-use.

## Agents

### `POST /api/agents/research`

Runs the Research Agent synchronously and persists results.

```jsonc
// Request body
{
  "focusTopics": ["AI tools", "productivity"],   // optional, default []
  "types": ["TRENDING_TOPIC", "VIRAL_HASHTAG"],   // optional, default: all 6 types
  "limitPerType": 5                                // optional, 1-20, default 5
}
```

```jsonc
// Response
{ "findings": [ { "type": "TRENDING_TOPIC", "topic": "...", "summary": "...", "score": 0.8, ... } ] }
```

### `GET /api/agents/research?limit=50`

Lists the team's most recent research findings.

### `POST /api/agents/content-plan`

Runs the Content Planning Agent.

```jsonc
{
  "startDate": "2026-07-01",
  "endDate": "2026-07-07",
  "platforms": ["X", "YOUTUBE_SHORTS"],
  "postsPerPlatformPerDay": 1,        // optional, 1-10, default 1
  "researchFindingIds": ["..."]        // optional; defaults to the 20 most recent findings
}
```

### `GET /api/agents/content-plan?limit=50`

Lists the team's upcoming content plan items.

### `POST /api/agents/script`

Runs the Script Writer Agent for an existing content plan item.

```jsonc
{
  "contentPlanItemId": "clx...",
  "platform": "X",
  "category": "TECHNOLOGY",
  "title": "5 AI tools that save you an hour a day",
  "brief": "Punchy, no jargon"   // optional
}
```

Persists a `ContentAsset` and advances the plan item to `DRAFT`.

## Chat

### `POST /api/chat`

The AI Chat Assistant. Runs a Claude tool-use loop (see
`apps/web/lib/chat-tools.ts`) that can call every agent —
`trigger_research_agent`, `trigger_content_planning_agent`,
`trigger_script_writer_agent`, `trigger_image_agent`, `trigger_voice_agent`,
`trigger_scheduling_agent` — plus read-only queries (`list_content_plan`,
`list_scheduled_posts`, `list_social_accounts`, `show_analytics_summary`)
on the caller's behalf.

```jsonc
// Request
{ "message": "Research trending AI topics and plan next week for X" }

// Response
{ "reply": "...", "toolCalls": [ { "tool": "trigger_research_agent", "input": {...}, "output": {...} } ] }
```

Conversation history (up to the last 20 messages) is persisted per team
and replayed as context on each request.

## Social accounts

### `GET /api/social-accounts`

Lists the team's connected social accounts (never returns the encrypted
token).

### `POST /api/social-accounts`

Connects an account by pasting an already-obtained OAuth access token —
there's no public OAuth callback URL in this environment for a full
redirect flow. Requires `OWNER`/`ADMIN`. The token is encrypted at rest.

```jsonc
{
  "platform": "X",
  "handle": "@yourbrand",
  "externalAccountId": "1234567890",
  "accessToken": "..."
}
```

Upserts on `(teamId, platform, externalAccountId)`.

## Reads

### `GET /api/scheduled-posts?limit=50`

Lists the team's scheduled/queued/published posts, including the
connected social account.

### `GET /api/team`

Returns the caller's team and role.

### `PATCH /api/team`

Updates the team's display name. Requires `OWNER`/`ADMIN`. Writes an
`AuditLog` entry.

```jsonc
{ "name": "New workspace name" }
```

### `GET /api/team/automation`

Returns the team's automation settings (`null` if not configured).

### `PATCH /api/team/automation`

Updates automation settings (focus topics, platforms, posts/platform/day)
that drive the worker's daily cron fan-out. Requires `OWNER`/`ADMIN`.
Writes an `AuditLog` entry.

```jsonc
{
  "focusTopics": ["AI tools", "productivity"],
  "platforms": ["X", "YOUTUBE_SHORTS"],
  "postsPerPlatformPerDay": 1
}
```

## Health

### `GET /api/health`

Runs `SELECT 1` against Postgres. Returns `{ "status": "ok" }` or a 503
with the error message — suitable for container/orchestrator health
checks.
