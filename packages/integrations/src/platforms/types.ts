import type { Platform } from "@muma/types";

export interface PublishPostInput {
  text: string;
  mediaUrls?: string[];
}

export interface PublishPostResult {
  externalPostId: string;
  externalUrl: string;
}

export interface PlatformMetrics {
  views: number;
  likes: number;
  comments: number;
  shares: number;
  watchTimeSeconds: number;
  clickThroughRate: number;
  engagementRate: number;
}

/**
 * Common contract every social platform client must implement. The
 * Scheduling/Publishing agent and the Analytics agent depend only on this
 * interface, never on a specific platform SDK.
 */
export interface SocialPlatformClient {
  readonly platform: Platform;
  publish(accountCredentials: Record<string, string>, input: PublishPostInput): Promise<PublishPostResult>;
  fetchMetrics(accountCredentials: Record<string, string>, externalPostId: string): Promise<PlatformMetrics>;
  replyToComment(
    accountCredentials: Record<string, string>,
    externalPostId: string,
    commentId: string,
    replyText: string,
  ): Promise<void>;
}

export class PlatformNotImplementedError extends Error {
  constructor(platform: Platform) {
    super(
      `The ${platform} platform client is not implemented yet. See docs/ARCHITECTURE.md ` +
        "delivery plan item 8 — social platform integrations are added incrementally.",
    );
    this.name = "PlatformNotImplementedError";
  }
}
