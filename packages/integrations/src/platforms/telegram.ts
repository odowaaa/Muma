import type {
  PlatformMetrics,
  PublishPostInput,
  PublishPostResult,
  SocialPlatformClient,
} from "./types";
import { requireCredential } from "./util";

interface TelegramMessage {
  message_id: number;
  chat: { id: number; username?: string };
}

interface TelegramResponse<T> {
  ok: boolean;
  result?: T;
  description?: string;
}

async function telegramFetch<T>(botToken: string, method: string, body: Record<string, unknown>): Promise<T> {
  const response = await fetch(`https://api.telegram.org/bot${botToken}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const data = (await response.json()) as TelegramResponse<T>;
  if (!response.ok || !data.ok || data.result === undefined) {
    throw new Error(`Telegram API ${method} failed (${response.status}): ${data.description ?? "unknown error"}`);
  }
  return data.result;
}

/**
 * Telegram platform client. Publishes to a channel/chat using a bot
 * token — `accountCredentials.accessToken` is the bot token, and
 * `accountCredentials.externalAccountId` is the target chat ID (the bot
 * must already be an admin of that channel).
 *
 * Note: the Bot API doesn't expose view/reaction counts for channel
 * posts, so `fetchMetrics` honestly reports 0s across the board rather
 * than fabricating engagement data — tracked as a follow-up if Telegram
 * ever exposes this (e.g. via the MTProto client API instead of Bot API).
 */
export class TelegramPlatformClient implements SocialPlatformClient {
  readonly platform = "TELEGRAM" as const;

  async publish(
    accountCredentials: Record<string, string>,
    input: PublishPostInput,
  ): Promise<PublishPostResult> {
    const botToken = requireCredential(accountCredentials, "accessToken", "Telegram");
    const chatId = requireCredential(accountCredentials, "externalAccountId", "Telegram");

    const message = await telegramFetch<TelegramMessage>(botToken, "sendMessage", {
      chat_id: chatId,
      text: input.text,
    });

    const externalUrl = message.chat.username
      ? `https://t.me/${message.chat.username}/${message.message_id}`
      : `https://t.me/c/${String(message.chat.id).replace(/^-100/, "")}/${message.message_id}`;

    return { externalPostId: String(message.message_id), externalUrl };
  }

  async fetchMetrics(_accountCredentials: Record<string, string>, _externalPostId: string): Promise<PlatformMetrics> {
    return {
      views: 0,
      likes: 0,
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
    const botToken = requireCredential(accountCredentials, "accessToken", "Telegram");
    const chatId = requireCredential(accountCredentials, "externalAccountId", "Telegram");

    await telegramFetch(botToken, "sendMessage", {
      chat_id: chatId,
      text: replyText,
      reply_to_message_id: Number(commentId),
    });
  }
}
