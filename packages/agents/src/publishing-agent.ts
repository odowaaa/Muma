import { prisma } from "@muma/database";
import { decryptSecret } from "@muma/config";
import { getPlatformClient } from "@muma/integrations";
import type { PublishingAgentInput, PublishingAgentOutput } from "@muma/types";
import { BaseAgent, type AgentRunContext } from "./base-agent";

export class PublishingAgent extends BaseAgent<PublishingAgentInput, PublishingAgentOutput> {
  protected readonly agentType = "PUBLISHING" as const;

  protected async execute(input: PublishingAgentInput, _context: AgentRunContext): Promise<PublishingAgentOutput> {
    const scheduledPost = await prisma.scheduledPost.findUniqueOrThrow({
      where: { id: input.scheduledPostId },
      include: { contentAsset: true, socialAccount: true },
    });

    if (!scheduledPost.contentAsset) {
      throw new Error(`ScheduledPost ${scheduledPost.id} has no linked content asset to publish`);
    }
    if (!scheduledPost.socialAccount.accessTokenEncrypted) {
      throw new Error(`Social account ${scheduledPost.socialAccount.id} has no stored access token`);
    }

    const client = getPlatformClient(scheduledPost.platform);
    const credentials = {
      accessToken: decryptSecret(scheduledPost.socialAccount.accessTokenEncrypted),
      externalAccountId: scheduledPost.socialAccount.externalAccountId,
    };

    const asset = scheduledPost.contentAsset;
    const text = asset.hashtags.length
      ? `${asset.body}\n\n${asset.hashtags.map((h) => `#${h}`).join(" ")}`
      : asset.body;

    try {
      const result = await client.publish(credentials, { text });

      await prisma.scheduledPost.update({
        where: { id: scheduledPost.id },
        data: {
          status: "PUBLISHED",
          publishedAt: new Date(),
          externalPostId: result.externalPostId,
          externalUrl: result.externalUrl,
        },
      });

      return result;
    } catch (error) {
      await prisma.scheduledPost.update({
        where: { id: scheduledPost.id },
        data: {
          status: "FAILED",
          failureReason: error instanceof Error ? error.message : String(error),
        },
      });
      throw error;
    }
  }
}
