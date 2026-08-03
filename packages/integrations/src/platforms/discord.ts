import type {
  PlatformMetrics,
  PublishPostInput,
  PublishPostResult,
  SocialPlatformClient,
} from "./types";
import { requireCredential } from "./util";

const API_BASE = "https://discord.com/api/v10";

async function discordFetch<T>(botToken: string, path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bot ${botToken}`,
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Discord API request failed (${response.status}): ${body}`);
  }

  return (await response.json()) as T;
}

interface DiscordMessage {
  id: string;
  channel_id: string;
  reactions?: { count: number }[];
}

/**
 * Discord platform client. Publishes to a channel using a bot token —
 * `accountCredentials.accessToken` is the bot token, and
 * `accountCredentials.externalAccountId` is the target channel ID (both
 * come from `SocialAccount`; the "account" being connected is really a
 * channel, unlike X where the token identifies the poster directly).
 *
 * Note: Discord's bot API doesn't expose view/impression counts for a
 * message (no analog to X's impression_count), so `fetchMetrics` can only
 * report reaction counts as a likes proxy — `views`, `watchTimeSeconds`,
 * `clickThroughRate`, and `engagementRate` are honestly reported as 0
 * rather than fabricated.
 */
export class DiscordPlatformClient implements SocialPlatformClient {
  readonly platform = "DISCORD" as const;

  async publish(
    accountCredentials: Record<string, string>,
    input: PublishPostInput,
  ): Promise<PublishPostResult> {
    const botToken = requireCredential(accountCredentials, "accessToken", "Discord");
    const channelId = requireCredential(accountCredentials, "externalAccountId", "Discord");

    const message = await discordFetch<DiscordMessage>(botToken, `/channels/${channelId}/messages`, {
      method: "POST",
      body: JSON.stringify({ content: input.text.slice(0, 2000) }),
    });

    const guildId = await this.fetchGuildId(botToken, channelId);
    return {
      externalPostId: message.id,
      externalUrl: `https://discord.com/channels/${guildId ?? "@me"}/${channelId}/${message.id}`,
    };
  }

  async fetchMetrics(
    accountCredentials: Record<string, string>,
    externalPostId: string,
  ): Promise<PlatformMetrics> {
    const botToken = requireCredential(accountCredentials, "accessToken", "Discord");
    const channelId = requireCredential(accountCredentials, "externalAccountId", "Discord");

    const message = await discordFetch<DiscordMessage>(
      botToken,
      `/channels/${channelId}/messages/${externalPostId}`,
    );

    const likes = (message.reactions ?? []).reduce((sum, reaction) => sum + reaction.count, 0);

    return {
      views: 0,
      likes,
      comments: 0,
      shares: 0,
      watchTimeSeconds: 0,
      clickThroughRate: 0,
      engagementRate: 0,
    };
  }

  async replyToComment(
    accountCredentials: Record<string, string>,
    _externalPostId: string,
    commentId: string,
    replyText: string,
  ): Promise<void> {
    const botToken = requireCredential(accountCredentials, "accessToken", "Discord");
    const channelId = requireCredential(accountCredentials, "externalAccountId", "Discord");

    await discordFetch(botToken, `/channels/${channelId}/messages`, {
      method: "POST",
      body: JSON.stringify({
        content: replyText.slice(0, 2000),
        message_reference: { message_id: commentId },
      }),
    });
  }

  private async fetchGuildId(botToken: string, channelId: string): Promise<string | undefined> {
    try {
      const channel = await discordFetch<{ guild_id?: string }>(botToken, `/channels/${channelId}`);
      return channel.guild_id;
    } catch {
      return undefined;
    }
  }
}
