import nodemailer from "nodemailer";
import { prisma } from "@muma/database";
import { getEnv, createLogger } from "@muma/config";
import type { NotificationAgentInput, NotificationAgentOutput } from "@muma/types";
import { BaseAgent, type AgentRunContext } from "./base-agent";

const logger = createLogger("notification-agent");
const DAY_MS = 24 * 60 * 60 * 1000;

const PERIOD_WINDOW_MS: Record<NonNullable<NotificationAgentInput["period"]>, number> = {
  daily: DAY_MS,
  weekly: 7 * DAY_MS,
  monthly: 30 * DAY_MS,
};

const PERIOD_LABEL: Record<NonNullable<NotificationAgentInput["period"]>, string> = {
  daily: "daily",
  weekly: "weekly",
  monthly: "monthly",
};

async function sumAnalytics(teamId: string, since: Date, until: Date) {
  const snapshots = await prisma.analyticsSnapshot.findMany({
    where: { teamId, capturedAt: { gte: since, lt: until } },
  });
  return snapshots.reduce(
    (acc, s) => {
      acc.views += s.views;
      acc.likes += s.likes;
      acc.comments += s.comments;
      acc.shares += s.shares;
      return acc;
    },
    { views: 0, likes: 0, comments: 0, shares: 0 },
  );
}

function formatGrowth(current: number, previous: number): string {
  if (previous === 0) return current > 0 ? "new" : "flat";
  const pct = ((current - previous) / previous) * 100;
  return `${pct >= 0 ? "+" : ""}${pct.toFixed(0)}%`;
}

async function buildSummary(teamId: string, period: NonNullable<NotificationAgentInput["period"]>): Promise<string> {
  const windowMs = PERIOD_WINDOW_MS[period];
  const now = new Date();
  const since = new Date(now.getTime() - windowMs);

  const [postsPublished, totals, failedRuns, insights] = await Promise.all([
    prisma.scheduledPost.count({ where: { teamId, status: "PUBLISHED", publishedAt: { gte: since } } }),
    sumAnalytics(teamId, since, now),
    prisma.agentRun.count({ where: { teamId, status: "FAILED", startedAt: { gte: since } } }),
    prisma.performanceInsight.findMany({ where: { teamId }, orderBy: { generatedAt: "desc" }, take: 5 }),
  ]);

  const lines = [
    `Muma ${PERIOD_LABEL[period]} report — ${now.toISOString().slice(0, 10)}`,
    "",
    `Posts published: ${postsPublished}`,
    `Views: ${totals.views} | Likes: ${totals.likes} | Comments: ${totals.comments} | Shares: ${totals.shares}`,
    `Errors: ${failedRuns}`,
  ];

  // Growth comparison against the prior equivalent window — the closest thing
  // to a "growth report" we can produce from data we actually collect (no
  // third-party SEO/rank-tracking or competitor-metrics source is wired up,
  // so this stays scoped to Muma's own analytics rather than fabricating those).
  if (period !== "daily") {
    const previousSince = new Date(since.getTime() - windowMs);
    const previousTotals = await sumAnalytics(teamId, previousSince, since);
    lines.push(
      "",
      `Growth vs. prior ${PERIOD_LABEL[period]} period: views ${formatGrowth(totals.views, previousTotals.views)}, ` +
        `engagement (likes+comments+shares) ${formatGrowth(
          totals.likes + totals.comments + totals.shares,
          previousTotals.likes + previousTotals.comments + previousTotals.shares,
        )}`,
    );
  }

  if (insights.length > 0) {
    lines.push("", "AI recommendations (from the Learning Agent):");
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
    const period = input.period ?? "daily";
    const summary = await buildSummary(input.teamId, period);
    const subject = `Muma ${PERIOD_LABEL[period]} report — ${new Date().toISOString().slice(0, 10)}`;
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
