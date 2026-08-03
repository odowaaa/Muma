import nodemailer from "nodemailer";
import { prisma } from "@muma/database";
import { getEnv, createLogger } from "@muma/config";
import type { NotificationAgentInput, NotificationAgentOutput } from "@muma/types";
import { BaseAgent, type AgentRunContext } from "./base-agent";

const logger = createLogger("notification-agent");
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

async function buildSummary(teamId: string): Promise<string> {
  const since = new Date(Date.now() - TWENTY_FOUR_HOURS_MS);

  const [postsPublished, snapshots, failedRuns, insights] = await Promise.all([
    prisma.scheduledPost.count({ where: { teamId, status: "PUBLISHED", publishedAt: { gte: since } } }),
    prisma.analyticsSnapshot.findMany({ where: { teamId, capturedAt: { gte: since } } }),
    prisma.agentRun.count({ where: { teamId, status: "FAILED", startedAt: { gte: since } } }),
    prisma.performanceInsight.findMany({ where: { teamId }, orderBy: { generatedAt: "desc" }, take: 3 }),
  ]);

  const totals = snapshots.reduce(
    (acc, s) => {
      acc.views += s.views;
      acc.likes += s.likes;
      acc.comments += s.comments;
      acc.shares += s.shares;
      return acc;
    },
    { views: 0, likes: 0, comments: 0, shares: 0 },
  );

  const lines = [
    `Muma daily report — ${new Date().toISOString().slice(0, 10)}`,
    "",
    `Posts published (last 24h): ${postsPublished}`,
    `Views: ${totals.views} | Likes: ${totals.likes} | Comments: ${totals.comments} | Shares: ${totals.shares}`,
    `Errors (last 24h): ${failedRuns}`,
  ];

  if (insights.length > 0) {
    lines.push("", "Suggestions:");
    for (const insight of insights) {
      lines.push(`- ${insight.insight}`);
    }
  }

  return lines.join("\n");
}

async function sendEmail(recipients: string[], subject: string, body: string): Promise<void> {
  const env = getEnv();
  if (!env.SMTP_HOST || !env.NOTIFICATION_EMAIL_FROM || recipients.length === 0) {
    throw new Error("email not configured (SMTP_HOST/NOTIFICATION_EMAIL_FROM) or no recipients");
  }

  const transport = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } : undefined,
  });

  await transport.sendMail({
    from: env.NOTIFICATION_EMAIL_FROM,
    to: recipients.join(", "),
    subject,
    text: body,
  });
}

async function sendTelegram(body: string): Promise<void> {
  const env = getEnv();
  if (!env.TELEGRAM_BOT_TOKEN || !env.NOTIFICATION_TELEGRAM_CHAT_ID) {
    throw new Error("Telegram not configured (TELEGRAM_BOT_TOKEN/NOTIFICATION_TELEGRAM_CHAT_ID)");
  }

  const response = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: env.NOTIFICATION_TELEGRAM_CHAT_ID, text: body }),
  });

  if (!response.ok) {
    throw new Error(`Telegram sendMessage failed (${response.status}): ${await response.text()}`);
  }
}

async function sendDiscord(body: string): Promise<void> {
  const env = getEnv();
  if (!env.NOTIFICATION_DISCORD_WEBHOOK_URL) {
    throw new Error("Discord not configured (NOTIFICATION_DISCORD_WEBHOOK_URL)");
  }

  const response = await fetch(env.NOTIFICATION_DISCORD_WEBHOOK_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content: body.slice(0, 2000) }),
  });

  if (!response.ok) {
    throw new Error(`Discord webhook failed (${response.status}): ${await response.text()}`);
  }
}

export class NotificationAgent extends BaseAgent<NotificationAgentInput, NotificationAgentOutput> {
  protected readonly agentType = "NOTIFICATION" as const;

  protected async execute(input: NotificationAgentInput, _context: AgentRunContext): Promise<NotificationAgentOutput> {
    const summary = await buildSummary(input.teamId);
    const subject = `Muma daily report — ${new Date().toISOString().slice(0, 10)}`;
    const channelsSent: string[] = [];

    const members = await prisma.teamMember.findMany({ where: { teamId: input.teamId }, include: { user: true } });
    const recipientEmails = members.map((m) => m.user.email);

    const attempts: { channel: "EMAIL" | "TELEGRAM" | "DISCORD"; send: () => Promise<void> }[] = [
      { channel: "EMAIL", send: () => sendEmail(recipientEmails, subject, summary) },
      { channel: "TELEGRAM", send: () => sendTelegram(summary) },
      { channel: "DISCORD", send: () => sendDiscord(summary) },
    ];

    for (const attempt of attempts) {
      try {
        await attempt.send();
        await prisma.notification.create({
          data: {
            teamId: input.teamId,
            channel: attempt.channel,
            subject,
            body: summary,
            sentAt: new Date(),
          },
        });
        channelsSent.push(attempt.channel);
      } catch (error) {
        logger.info(
          { teamId: input.teamId, channel: attempt.channel, error: error instanceof Error ? error.message : error },
          "notification channel skipped or failed",
        );
      }
    }

    return { channelsSent, summary };
  }
}
