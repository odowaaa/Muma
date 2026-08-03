import { prisma } from "@muma/database";
import type { LearningAgentInput, LearningAgentOutput, PerformanceInsightDraft, Platform } from "@muma/types";
import { BaseAgent, type AgentRunContext } from "./base-agent";

const MIN_SNAPSHOTS_TO_LEARN = 3;
const MIN_SAMPLES_PER_GROUP = 2;

interface Aggregate {
  sum: number;
  count: number;
  platform?: Platform;
}

function accumulate(map: Map<string, Aggregate>, key: string, engagementRate: number, platform?: Platform) {
  const existing = map.get(key) ?? { sum: 0, count: 0, platform };
  existing.sum += engagementRate;
  existing.count += 1;
  map.set(key, existing);
}

function topEntry(map: Map<string, Aggregate>): [string, Aggregate] | undefined {
  let best: [string, Aggregate] | undefined;
  for (const entry of map) {
    if (entry[1].count < MIN_SAMPLES_PER_GROUP) continue;
    const avg = entry[1].sum / entry[1].count;
    const bestAvg = best ? best[1].sum / best[1].count : -Infinity;
    if (avg > bestAvg) best = entry;
  }
  return best;
}

function confidenceFromSampleSize(count: number): number {
  return Math.min(1, count / 10);
}

export class LearningAgent extends BaseAgent<LearningAgentInput, LearningAgentOutput> {
  protected readonly agentType = "LEARNING" as const;

  protected async execute(input: LearningAgentInput, _context: AgentRunContext): Promise<LearningAgentOutput> {
    const snapshots = await prisma.analyticsSnapshot.findMany({
      where: { teamId: input.teamId },
      include: {
        scheduledPost: {
          include: { contentAsset: { include: { contentPlanItem: true } } },
        },
      },
    });

    if (snapshots.length < MIN_SNAPSHOTS_TO_LEARN) {
      return { insights: [] };
    }

    const byCategory = new Map<string, Aggregate>();
    const byHour = new Map<string, Aggregate>();
    const byHashtag = new Map<string, Aggregate>();
    const byPlatform = new Map<string, Aggregate>();

    for (const snapshot of snapshots) {
      const post = snapshot.scheduledPost;
      const asset = post.contentAsset;
      const planItem = asset?.contentPlanItem;

      if (planItem) {
        accumulate(byCategory, planItem.category, snapshot.engagementRate, post.platform);
      }

      const hour = post.scheduledFor.getUTCHours();
      accumulate(byHour, String(hour), snapshot.engagementRate);

      for (const tag of asset?.hashtags ?? []) {
        accumulate(byHashtag, tag, snapshot.engagementRate);
      }

      accumulate(byPlatform, post.platform, snapshot.engagementRate, post.platform);
    }

    const insights: PerformanceInsightDraft[] = [];

    const bestCategory = topEntry(byCategory);
    if (bestCategory) {
      const [category, agg] = bestCategory;
      insights.push({
        category: "best_topic",
        platform: agg.platform,
        insight: `"${category.replaceAll("_", " ")}" content averages a ${(
          (agg.sum / agg.count) *
          100
        ).toFixed(1)}% engagement rate across ${agg.count} post(s) — your best-performing category so far.`,
        confidence: confidenceFromSampleSize(agg.count),
      });
    }

    const bestHour = topEntry(byHour);
    if (bestHour) {
      const [hour, agg] = bestHour;
      insights.push({
        category: "best_posting_time",
        insight: `Posts scheduled around ${hour}:00 UTC average a ${((agg.sum / agg.count) * 100).toFixed(
          1,
        )}% engagement rate across ${agg.count} post(s) — your best-performing time slot so far.`,
        confidence: confidenceFromSampleSize(agg.count),
      });
    }

    const bestHashtag = topEntry(byHashtag);
    if (bestHashtag) {
      const [tag, agg] = bestHashtag;
      insights.push({
        category: "best_hashtag",
        insight: `#${tag} appears on posts averaging a ${((agg.sum / agg.count) * 100).toFixed(
          1,
        )}% engagement rate across ${agg.count} post(s).`,
        confidence: confidenceFromSampleSize(agg.count),
      });
    }

    const bestPlatform = topEntry(byPlatform);
    if (bestPlatform) {
      const [platform, agg] = bestPlatform;
      insights.push({
        category: "best_platform",
        platform: platform as Platform,
        insight: `${platform} posts average a ${((agg.sum / agg.count) * 100).toFixed(
          1,
        )}% engagement rate across ${agg.count} post(s) — your strongest platform so far.`,
        confidence: confidenceFromSampleSize(agg.count),
      });
    }

    if (insights.length > 0) {
      await prisma.performanceInsight.createMany({
        data: insights.map((i) => ({
          teamId: input.teamId,
          category: i.category,
          platform: i.platform,
          insight: i.insight,
          confidence: i.confidence,
        })),
      });
    }

    return { insights };
  }
}
