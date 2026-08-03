import type { ConnectionOptions } from "bullmq";
import { getEnv } from "@muma/config";

/**
 * Returns a plain RedisOptions object (rather than instantiating our own
 * ioredis client) so every Queue/Worker gets identical connection settings
 * while letting BullMQ create connections with its own bundled ioredis
 * version — avoids a cross-package-version type mismatch between our
 * ioredis and the one bullmq depends on internally.
 */
export function getRedisConnectionOptions(): ConnectionOptions {
  const url = new URL(getEnv().REDIS_URL);
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    username: url.username || undefined,
    password: url.password || undefined,
    maxRetriesPerRequest: null,
  };
}
