import { prisma } from "@muma/database";
import { DEFAULT_BEST_POSTING_HOURS_UTC } from "@muma/config";
import type { SchedulingAgentInput, SchedulingAgentOutput } from "@muma/types";
import { BaseAgent, type AgentRunContext } from "./base-agent";

/**
 * Picks the next best posting slot for a platform, starting from `after`.
 * Uses the static per-platform heuristic in @muma/config until the Learning
 * Agent has accumulated enough PerformanceInsight data to override it
 * per-team (see docs/ARCHITECTURE.md).
 */
function nextBestSlot(platform: keyof typeof DEFAULT_BEST_POSTING_HOURS_UTC, after: Date): Date {
  const hours = [...DEFAULT_BEST_POSTING_HOURS_UTC[platform]].sort((a, b) => a - b);
  const candidate = new Date(after);

  for (let dayOffset = 0; dayOffset < 8; dayOffset++) {
    for (const hour of hours) {
      const slot = new Date(candidate);
      slot.setUTCDate(candidate.getUTCDate() + dayOffset);
      slot.setUTCHours(hour, 0, 0, 0);
      if (slot.getTime() > after.getTime()) {
        return slot;
      }
    }
  }

  // Fallback (should be unreachable given the loop above): tomorrow at the first best hour.
  const fallback = new Date(after);
  fallback.setUTCDate(fallback.getUTCDate() + 1);
  fallback.setUTCHours(hours[0] ?? 12, 0, 0, 0);
  return fallback;
}

export class SchedulingAgent extends BaseAgent<SchedulingAgentInput, SchedulingAgentOutput> {
  protected readonly agentType = "SCHEDULING" as const;

  protected async execute(input: SchedulingAgentInput, _context: AgentRunContext): Promise<SchedulingAgentOutput> {
    const asset = await prisma.contentAsset.findUniqueOrThrow({ where: { id: input.contentAssetId } });
    const socialAccount = await prisma.socialAccount.findUniqueOrThrow({ where: { id: input.socialAccountId } });

    if (socialAccount.platform !== asset.platform) {
      throw new Error(
        `Platform mismatch: content asset is for ${asset.platform} but social account is for ${socialAccount.platform}`,
      );
    }

    const after = input.preferredDate ? new Date(`${input.preferredDate}T00:00:00.000Z`) : new Date();
    const scheduledFor = nextBestSlot(asset.platform, after);

    const scheduledPost = await prisma.scheduledPost.create({
      data: {
        teamId: input.teamId,
        contentPlanItemId: asset.contentPlanItemId,
        contentAssetId: asset.id,
        socialAccountId: socialAccount.id,
        platform: asset.platform,
        status: "SCHEDULED",
        scheduledFor,
      },
    });

    await prisma.contentPlanItem.update({
      where: { id: asset.contentPlanItemId },
      data: { status: "SCHEDULED" },
    });

    return { scheduledPostId: scheduledPost.id, scheduledFor: scheduledFor.toISOString() };
  }
}
