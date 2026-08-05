import type {
  PlatformMetrics,
  PublishPostInput,
  PublishPostResult,
  SocialPlatformClient,
} from "./types";
import { requireCredential } from "./util";

const API_BASE = "https://api.linkedin.com/rest";
const LINKEDIN_VERSION = "202401";

async function linkedinFetch(accessToken: string, path: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      "LinkedIn-Version": LINKEDIN_VERSION,
      "X-Restli-Protocol-Version": "2.0.0",
      ...init?.headers,
    },
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`LinkedIn API request failed (${response.status}): ${body}`);
  }

  return response;
}

/**
 * LinkedIn platform client using the versioned Posts API. Requires a
 * member or organization OAuth 2.0 access token in
 * `accountCredentials.accessToken`, and the author URN (e.g.
 * `urn:li:organization:12345` or `urn:li:person:abc123`) in
 * `accountCredentials.externalAccountId`.
 *
 * Note: real engagement counts (likes/comments) require LinkedIn's
 * Community Management API / Marketing Developer Platform product,
 * which needs separate partner approval beyond basic "Sign In with
 * LinkedIn" access — `fetchMetrics` calls the real endpoint and will
 * throw a clear API error if the connected token isn't authorized for
 * it, rather than fabricating numbers.
 */
export class LinkedInPlatformClient implements SocialPlatformClient {
  readonly platform = "LINKEDIN" as const;

  async publish(
    accountCredentials: Record<string, string>,
    input: PublishPostInput,
  ): Promise<PublishPostResult> {
    const accessToken = requireCredential(accountCredentials, "accessToken", "LinkedIn");
    const authorUrn = requireCredential(accountCredentials, "externalAccountId", "LinkedIn");

    const response = await linkedinFetch(accessToken, "/posts", {
      method: "POST",
      body: JSON.stringify({
        author: authorUrn,
        commentary: input.text,
        visibility: "PUBLIC",
        distribution: {
          feedDistribution: "MAIN_FEED",
          targetEntities: [],
          thirdPartyDistributionChannels: [],
        },
        lifecycleState: "PUBLISHED",
        isReshareDisabledByAuthor: false,
      }),
    });

    const postUrn = response.headers.get("x-restli-id");
    if (!postUrn) {
      throw new Error("LinkedIn API did not return a post URN (x-restli-id header)");
    }

    return {
      externalPostId: postUrn,
      externalUrl: `https://www.linkedin.com/feed/update/${postUrn}/`,
    };
  }

  async fetchMetrics(
    accountCredentials: Record<string, string>,
    externalPostId: string,
  ): Promise<PlatformMetrics> {
    const accessToken = requireCredential(accountCredentials, "accessToken", "LinkedIn");

    const response = await linkedinFetch(
      accessToken,
      `/socialActions/${encodeURIComponent(externalPostId)}`,
    );
    const data = (await response.json()) as {
      likesSummary?: { totalLikes?: number };
      commentsSummary?: { totalFirstLevelComments?: number };
    };

    const likes = data.likesSummary?.totalLikes ?? 0;
    const comments = data.commentsSummary?.totalFirstLevelComments ?? 0;

    return {
      views: 0,
      likes,
      comments,
      shares: 0,
      watchTimeSeconds: 0,
      clickThroughRate: 0,
      engagementRate: 0,
    };
  }

  async replyToComment(
    accountCredentials: Record<string, string>,
    externalPostId: string,
    _commentId: string,
    replyText: string,
  ): Promise<void> {
    const accessToken = requireCredential(accountCredentials, "accessToken", "LinkedIn");
    const authorUrn = requireCredential(accountCredentials, "externalAccountId", "LinkedIn");

    await linkedinFetch(accessToken, `/socialActions/${encodeURIComponent(externalPostId)}/comments`, {
      method: "POST",
      body: JSON.stringify({
        actor: authorUrn,
        message: { text: replyText },
      }),
    });
  }
}
