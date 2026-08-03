import "server-only";
import Redis from "ioredis";
import { NextResponse } from "next/server";
import { getEnv } from "@muma/config";

let client: Redis | undefined;

function getClient(): Redis {
  if (!client) {
    client = new Redis(getEnv().REDIS_URL, { maxRetriesPerRequest: null });
  }
  return client;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  limit: number;
}

/**
 * Fixed-window rate limiter backed by Redis (already a required dependency
 * for BullMQ), so limits are enforced correctly even if apps/web runs as
 * multiple instances. `key` should identify the caller — typically a
 * `${teamId}:${route}` pair so limits are per-team, not global.
 */
export async function checkRateLimit(key: string): Promise<RateLimitResult> {
  const env = getEnv();
  const redis = getClient();
  const window = Math.floor(Date.now() / env.RATE_LIMIT_WINDOW_MS);
  const redisKey = `ratelimit:${key}:${window}`;

  const count = await redis.incr(redisKey);
  if (count === 1) {
    await redis.pexpire(redisKey, env.RATE_LIMIT_WINDOW_MS);
  }

  return {
    allowed: count <= env.RATE_LIMIT_MAX_REQUESTS,
    remaining: Math.max(0, env.RATE_LIMIT_MAX_REQUESTS - count),
    limit: env.RATE_LIMIT_MAX_REQUESTS,
  };
}

/**
 * Convenience wrapper for API routes: returns a 429 NextResponse if the
 * caller (identified by `key`, typically `${teamId}:${routeName}`) has
 * exceeded RATE_LIMIT_MAX_REQUESTS in the current RATE_LIMIT_WINDOW_MS
 * window, or `null` if the request should proceed.
 */
export async function enforceRateLimit(key: string): Promise<NextResponse | null> {
  const result = await checkRateLimit(key);
  if (result.allowed) return null;

  return NextResponse.json(
    { error: "Rate limit exceeded. Please slow down and try again shortly." },
    { status: 429, headers: { "Retry-After": "60" } },
  );
}
