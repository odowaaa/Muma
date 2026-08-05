import type { Platform } from "@muma/types";
import { PlatformNotImplementedError, type SocialPlatformClient } from "./types";
import { XPlatformClient } from "./x";
import { DiscordPlatformClient } from "./discord";
import { TelegramPlatformClient } from "./telegram";
import { LinkedInPlatformClient } from "./linkedin";

export * from "./types";
export { XPlatformClient } from "./x";
export { DiscordPlatformClient } from "./discord";
export { TelegramPlatformClient } from "./telegram";
export { LinkedInPlatformClient } from "./linkedin";

const registry = new Map<Platform, SocialPlatformClient>([
  ["X", new XPlatformClient()],
  ["DISCORD", new DiscordPlatformClient()],
  ["TELEGRAM", new TelegramPlatformClient()],
  ["LINKEDIN", new LinkedInPlatformClient()],
]);

/**
 * Looks up the platform client for a given platform. Platforms without a
 * client yet (YouTube, TikTok, Instagram, ...) throw a descriptive error so
 * callers fail loudly instead of silently no-op'ing — see
 * docs/ARCHITECTURE.md delivery plan item 8 for the rollout order.
 */
export function getPlatformClient(platform: Platform): SocialPlatformClient {
  const client = registry.get(platform);
  if (!client) {
    throw new PlatformNotImplementedError(platform);
  }
  return client;
}
