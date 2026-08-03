import Anthropic from "@anthropic-ai/sdk";
import { prisma } from "@muma/database";
import { ContentPlanningAgent, ResearchAgent, ScriptWriterAgent } from "@muma/agents";
import type { Platform } from "@muma/types";

export const CHAT_TOOLS: Anthropic.Tool[] = [
  {
    name: "trigger_research_agent",
    description:
      "Runs the Research Agent to discover trending topics, viral news, competitor moves, Reddit discussions, hashtags, and keywords for the given focus topics. Use when the user asks to research trends or find content ideas.",
    input_schema: {
      type: "object",
      properties: {
        focusTopics: { type: "array", items: { type: "string" }, description: "Niches/topics to focus on" },
      },
      required: ["focusTopics"],
    },
  },
  {
    name: "trigger_content_planning_agent",
    description:
      "Generates a dated content calendar across the given platforms for a date range, using recent research findings. Use when the user asks to plan content or build a calendar.",
    input_schema: {
      type: "object",
      properties: {
        startDate: { type: "string", description: "ISO date, e.g. 2026-07-01" },
        endDate: { type: "string", description: "ISO date, e.g. 2026-07-07" },
        platforms: { type: "array", items: { type: "string" }, description: "Platform names, e.g. YOUTUBE_SHORTS, X" },
      },
      required: ["startDate", "endDate", "platforms"],
    },
  },
  {
    name: "trigger_script_writer_agent",
    description:
      "Writes a platform-optimized script/caption for an existing content plan item. Use when the user asks to write/generate/rewrite a script, caption, or post for a specific idea. If the user doesn't have a contentPlanItemId, call list_content_plan first to find one.",
    input_schema: {
      type: "object",
      properties: {
        contentPlanItemId: { type: "string" },
        platform: { type: "string" },
        category: { type: "string" },
        title: { type: "string" },
        brief: { type: "string", description: "Optional extra creative direction" },
      },
      required: ["contentPlanItemId", "platform", "category", "title"],
    },
  },
  {
    name: "list_content_plan",
    description: "Lists upcoming content plan items. Use when the user asks what's planned or to see content ideas.",
    input_schema: {
      type: "object",
      properties: { limit: { type: "number", description: "Max items to return, default 10" } },
    },
  },
  {
    name: "list_scheduled_posts",
    description: "Lists scheduled/queued/published posts. Use when the user asks about the schedule or what's queued.",
    input_schema: {
      type: "object",
      properties: { limit: { type: "number", description: "Max items to return, default 10" } },
    },
  },
  {
    name: "show_analytics_summary",
    description: "Summarizes recent analytics (views, likes, comments, shares, engagement rate). Use when the user asks to show analytics or performance.",
    input_schema: { type: "object", properties: {} },
  },
];

export async function executeTool(
  toolName: string,
  toolInput: Record<string, unknown>,
  teamId: string,
  userId: string,
): Promise<unknown> {
  switch (toolName) {
    case "trigger_research_agent": {
      const focusTopics = Array.isArray(toolInput.focusTopics) ? (toolInput.focusTopics as string[]) : [];
      return new ResearchAgent().run({ teamId, focusTopics }, { teamId, userId });
    }

    case "trigger_content_planning_agent": {
      return new ContentPlanningAgent().run(
        {
          teamId,
          startDate: String(toolInput.startDate),
          endDate: String(toolInput.endDate),
          platforms: (Array.isArray(toolInput.platforms) ? toolInput.platforms : []) as Platform[],
        },
        { teamId, userId },
      );
    }

    case "trigger_script_writer_agent": {
      return new ScriptWriterAgent().run(
        {
          teamId,
          contentPlanItemId: String(toolInput.contentPlanItemId),
          platform: String(toolInput.platform) as Platform,
          category: String(toolInput.category) as never,
          title: String(toolInput.title),
          brief: typeof toolInput.brief === "string" ? toolInput.brief : undefined,
        },
        { teamId, userId },
      );
    }

    case "list_content_plan": {
      const limit = typeof toolInput.limit === "number" ? toolInput.limit : 10;
      return prisma.contentPlanItem.findMany({
        where: { teamId },
        orderBy: { plannedDate: "asc" },
        take: limit,
      });
    }

    case "list_scheduled_posts": {
      const limit = typeof toolInput.limit === "number" ? toolInput.limit : 10;
      return prisma.scheduledPost.findMany({
        where: { teamId },
        orderBy: { scheduledFor: "asc" },
        take: limit,
      });
    }

    case "show_analytics_summary": {
      const snapshots = await prisma.analyticsSnapshot.findMany({
        where: { teamId },
        orderBy: { capturedAt: "desc" },
        take: 50,
      });
      if (snapshots.length === 0) {
        return { message: "No analytics data yet." };
      }
      const totals = snapshots.reduce(
        (acc, s) => {
          acc.views += s.views;
          acc.likes += s.likes;
          acc.comments += s.comments;
          acc.shares += s.shares;
          acc.engagementRate += s.engagementRate;
          return acc;
        },
        { views: 0, likes: 0, comments: 0, shares: 0, engagementRate: 0 },
      );
      return { ...totals, avgEngagementRate: totals.engagementRate / snapshots.length, sampleSize: snapshots.length };
    }

    default:
      throw new Error(`Unknown tool: ${toolName}`);
  }
}
