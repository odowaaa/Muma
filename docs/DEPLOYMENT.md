# Deployment Guide

Muma is two deployable processes plus managed Postgres/Redis:

- **`apps/web`** — stateless Next.js app (dashboard + API routes). Also
  connects to Redis directly for the API rate limiter, not just via BullMQ.
- **`apps/worker`** — long-running Node process (BullMQ workers + cron)

Both read the same environment variables (see
[ENVIRONMENT.md](ENVIRONMENT.md)) and the same `DATABASE_URL`/`REDIS_URL`.

## Option A — Docker Compose (any VM / DigitalOcean Droplet)

```bash
docker compose -f docker/docker-compose.yml up --build -d
```

This runs Postgres, Redis, `apps/web`, and `apps/worker` on one host. For
DigitalOcean specifically:

1. Provision a Droplet (or use DigitalOcean's Managed Postgres/Redis and
   point `DATABASE_URL`/`REDIS_URL` at them instead of the bundled
   containers — recommended for production so data survives redeploys).
2. Copy the repo and a production `.env` to the host.
3. `docker compose -f docker/docker-compose.yml up --build -d`.
4. Put a reverse proxy (nginx, Caddy, or DigitalOcean's App Platform/Load
   Balancer) in front of the `web` container for TLS.
5. Run `pnpm db:migrate:deploy` (or `docker compose exec web pnpm --filter
   @muma/database migrate:deploy`) against the production database as part
   of your release process.

## Option B — Railway

Railway maps cleanly onto the two-process model:

1. Create a Railway project, add **PostgreSQL** and **Redis** plugins —
   Railway injects their connection URLs as environment variables; map
   those to `DATABASE_URL` / `REDIS_URL`.
2. Add two services from this repo:
   - **web**: build command `pnpm install && pnpm --filter @muma/database
     generate && pnpm --filter @muma/web build`, start command `pnpm
     --filter @muma/web start`.
   - **worker**: build command `pnpm install && pnpm --filter
     @muma/database generate && pnpm --filter @muma/worker build`, start
     command `pnpm --filter @muma/worker start`.
3. Set the shared environment variables (see ENVIRONMENT.md) on both
   services — both need `REDIS_URL` (worker for BullMQ, web for rate
   limiting).
4. Run `pnpm --filter @muma/database migrate:deploy` as a Railway release
   command (or one-off shell) after each deploy that changes the schema.

## Option C — Vercel (web only) + Railway/Fly/DigitalOcean (worker)

Vercel is a good fit for `apps/web` (Next.js) but cannot run the
long-lived `apps/worker` process (serverless functions can't hold BullMQ
Worker connections open). Split the deployment:

1. **Vercel**: import the repo, set the root directory to `apps/web`,
   framework preset "Next.js". Add a build command override:
   `pnpm install --frozen-lockfile && pnpm --filter @muma/database
   generate && pnpm --filter @muma/web build` (Vercel's default install
   step won't run the Prisma generate step for a workspace package on its
   own). Set all required environment variables in the Vercel project
   settings, including `REDIS_URL` (used for rate limiting, not just
   queues).
2. **Worker**: deploy `apps/worker` to Railway, Fly.io, or a DigitalOcean
   Droplet/App Platform "worker" component pointed at the same Postgres
   and Redis instances used by the Vercel deployment.
3. Ensure both deployments' Redis/Postgres are reachable from both hosts
   (use a managed Postgres/Redis provider rather than a same-host
   container in this split setup).

## Database migrations in production

Always use `prisma migrate deploy` (not `migrate dev`) against production
databases — it applies existing migrations without prompting or
generating new ones:

```bash
pnpm --filter @muma/database migrate:deploy
```

Run this as an explicit release step in whichever platform you use, not
automatically inside the app's start command, so a bad migration doesn't
block rollback of the app image/deployment.

## Backups

`packages/database` is the source of truth; back up Postgres with your
platform's managed backup feature (DigitalOcean Managed Databases,
Railway's Postgres backups, or `pg_dump` on a cron if self-hosting). The
worker's daily job list already includes a "Backup database" task in the
automation plan (see docs/ARCHITECTURE.md) — wiring it to an actual
`pg_dump` + object-storage upload is tracked as follow-up work.
