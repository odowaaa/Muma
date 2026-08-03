import type {
  PlatformMetrics,
  PublishPostInput,
  PublishPostResult,
  SocialPlatformClient,
} from "./types";

const API_BASE = "https://api.twitter.com/2";

async function xFetch<T>(accessToken: string, path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`X API request failed (${response.status}): ${body}`);
  }

  return (await response.json()) as T;
}

/**
 * X (Twitter) platform client using the v2 API. Requires a per-account
 * OAuth 2.0 user-context access token in `accountCredentials.accessToken`.
 *
 * Note: media attachments require the v1.1 media/upload endpoint, which
 * uses OAuth 1.0a request signing — not yet implemented here, so
 * `publish` currently supports text-only posts. Tracked as a follow-up in
 * docs/ARCHITECTURE.md.
 */
export class XPlatformClient implements SocialPlatformClient {
  readonly platform = "X" as const;

  async publish(
    accountCredentials: Record<string, string>,
    input: PublishPostInput,
  ): Promise<PublishPostResult> {
    const accessToken = requireCredential(accountCredentials, "accessToken");

    const data = await xFetch<{ data: { id: string; text: string } }>(accessToken, "/tweets", {
      method: "POST",
      body: JSON.stringify({ text: input.text }),
    });

    return {
      externalPostId: data.data.id,
      externalUrl: `https://x.com/i/web/status/${data.data.id}`,
    };
  }

  async fetchMetrics(
    accountCredentials: Record<string, string>,
    externalPostId: string,
  ): Promise<PlatformMetrics> {
    const accessToken = requireCredential(accountCredentials, "accessToken");

    const data = await xFetch<{
      data: {
        public_metrics: {
          impression_count: number;
          like_count: number;
          reply_count: number;
          retweet_count: number;
          quote_count: number;
        };
      };
    }>(accessToken, `/tweets/${externalPostId}?tweet.fields=public_metrics`);

    const metrics = data.data.public_metrics;
    const engagements = metrics.like_count + metrics.reply_count + metrics.retweet_count + metrics.quote_count;
    const impressions = metrics.impression_count || 1;

    return {
      views: metrics.impression_count,
      likes: metrics.like_count,
      comments: metrics.reply_count,
      shares: metrics.retweet_count + metrics.quote_count,
      watchTimeSeconds: 0,
      clickThroughRate: 0,
      engagementRate: engagements / impressions,
    };
  }

  async replyToComment(
    accountCredentials: Record<string, string>,
    _externalPostId: string,
    commentId: string,
    replyText: string,
  ): Promise<void> {
    const accessToken = requireCredential(accountCredentials, "accessToken");

    await xFetch(accessToken, "/tweets", {
      method: "POST",
      body: JSON.stringify({
        text: replyText,
        reply: { in_reply_to_tweet_id: commentId },
      }),
    });
  }
}

function requireCredential(credentials: Record<string, string>, key: string): string {
  const value = credentials[key];
  if (!value) {
    throw new Error(`Missing required X credential: ${key}`);
  }
  return value;
}
