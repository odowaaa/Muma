import { prisma } from "@muma/database";
import { createLogger, decryptSecret } from "@muma/config";
import { getPlatformClient, PlatformNotImplementedError } from "@muma/integrations";
import type { AnalyticsAgentInput, AnalyticsAgentOutput, AnalyticsSnapshotDraft } from "@muma/types";
import { BaseAgent, type AgentRunContext } from "./base-agent";

const logger = createLogger("analytics-agent");
const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

export class AnalyticsAgent extends BaseAgent<AnalyticsAgentInput, AnalyticsAgentOutput> {
  protected readonly agentType = "ANALYTICS" as const;

  protected async execute(input: AnalyticsAgentInput, _context: AgentRunContext): Promise<AnalyticsAgentOutput> {
    const posts = await prisma.scheduledPost.findMany({
      where: {
        teamId: input.teamId,
        status: "PUBLISHED",
        externalPostId: { not: null },
        ...(input.scheduledPostIds?.length ? { id: { in: input.scheduledPostIds } } : {}),
      },
      include: { socialAccount: true, analytics: { orderBy: { capturedAt: "desc" }, take: 1 } },
      orderBy: { publishedAt: "desc" },
      take: 100,
    });

    const staleEnough = posts.filter((post) => {
      const lastSnapshot = post.analytics[0];
      return !lastSnapshot || Date.now() - lastSnapshot.capturedAt.getTime() > SIX_HOURS_MS;
    });

    const snapshots: AnalyticsSnapshotDraft[] = [];

    for (const post of staleEnough) {
      if (!post.socialAccount.accessTokenEncrypted || !post.externalPostId) continue;

      try {
        const client = getPlatformClient(post.platform);
        const credentials = {
          accessToken: decryptSecret(post.socialAccount.accessTokenEncrypted),
          externalAccountId: post.socialAccount.externalAccountId,
        };
        const metrics = await client.fetchMetrics(credentials, post.externalPostId);

        await prisma.analyticsSnapshot.create({
          data: {
            teamId: input.teamId,
            scheduledPostId: post.id,
            socialAccountId: post.socialAccount.id,
            views: metrics.views,
            likes: metrics.likes,
            comments: metrics.comments,
            shares: metrics.shares,
            watchTimeSeconds: metrics.watchTimeSeconds,
            clickThroughRate: metrics.clickThroughRate,
            engagementRate: metrics.engagementRate,
          },
        });

        snapshots.push({
          scheduledPostId: post.id,
          views: metrics.views,
          likes: metrics.likes,
          comments: metrics.comments,
          shares: metrics.shares,
          engagementRate: metrics.engagementRate,
        });
      } catch (error) {
        if (error instanceof PlatformNotImplementedError) {
          continue;
        }
        logger.error(
          { scheduledPostId: post.id, platform: post.platform, error: error instanceof Error ? error.message : error },
          "failed to fetch analytics for post",
        );
      }
    }

    return { snapshots };
  }
}
