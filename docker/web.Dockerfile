# syntax=docker/dockerfile:1
FROM node:20-alpine AS base
RUN corepack enable
WORKDIR /repo

FROM base AS deps
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml* ./
COPY apps/web/package.json apps/web/package.json
COPY packages/database/package.json packages/database/package.json
COPY packages/config/package.json packages/config/package.json
COPY packages/types/package.json packages/types/package.json
COPY packages/integrations/package.json packages/integrations/package.json
COPY packages/agents/package.json packages/agents/package.json
RUN pnpm install --frozen-lockfile || pnpm install

FROM deps AS build
COPY . .
RUN pnpm --filter @muma/database generate
# Next.js's build step (page data collection) imports API routes, which
# validates env vars via @muma/config even though it never connects to
# them at build time. These placeholders only need to satisfy that
# presence/format check — the real values are injected at container
# runtime via docker-compose's env_file/environment and take over then.
ENV DATABASE_URL="postgresql://build:build@localhost:5432/build" \
    REDIS_URL="redis://localhost:6379" \
    ENCRYPTION_KEY="0000000000000000000000000000000000000000000000000000000000000000"
RUN pnpm --filter @muma/web build

FROM base AS runner
ENV NODE_ENV=production
COPY --from=build /repo /repo
WORKDIR /repo/apps/web
EXPOSE 3000
CMD ["pnpm", "start"]
