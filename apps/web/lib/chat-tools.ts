import Anthropic from "@anthropic-ai/sdk";
import { prisma } from "@muma/database";
import {
  ContentPlanningAgent,
  ImageAgent,
  ResearchAgent,
  SchedulingAgent,
  ScriptWriterAgent,
  VoiceAgent,
} from "@muma/agents";
import type { MediaPurpose, Platform } from "@muma/types";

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
  {
    name: "trigger_image_agent",
    description:
      "Generates an image (thumbnail, feed post, carousel slide, infographic, quote card, or illustration) for a content asset. Use when the user asks to create a thumbnail or image.",
    input_schema: {
      type: "object",
      properties: {
        contentAssetId: { type: "string", description: "Content asset to derive the image from, if any" },
        purpose: {
          type: "string",
          description:
            "One of THUMBNAIL, FEED_POST, CAROUSEL_SLIDE, INFOGRAPHIC, QUOTE_CARD, ILLUSTRATION",
        },
        prompt: { type: "string", description: "Visual description, if not deriving from a content asset" },
        platform: { type: "string" },
      },
      required: ["purpose"],
    },
  },
  {
    name: "trigger_voice_agent",
    description: "Generates a voiceover audio file from text or a content asset's script. Use when the user asks for a voiceover or narration.",
    input_schema: {
      type: "object",
      properties: {
        contentAssetId: { type: "string" },
        text: { type: "string" },
        voiceId: { type: "string" },
      },
    },
  },
  {
    name: "trigger_scheduling_agent",
    description:
      "Schedules a content asset to publish on a connected social account at the next best posting time. Use when the user asks to schedule or queue a post. Call list_content_plan and list_social_accounts first if you don't have the IDs.",
    input_schema: {
      type: "object",
      properties: {
        contentAssetId: { type: "string" },
        socialAccountId: { type: "string" },
        preferredDate: { type: "string", description: "ISO date, e.g. 2026-07-02" },
      },
      required: ["contentAssetId", "socialAccountId"],
    },
  },
  {
    name: "list_social_accounts",
    description: "Lists connected social accounts. Use to find a socialAccountId before scheduling a post.",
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

    case "trigger_image_agent": {
      return new ImageAgent().run(
        {
          teamId,
          contentAssetId: typeof toolInput.contentAssetId === "string" ? toolInput.contentAssetId : undefined,
          purpose: String(toolInput.purpose) as MediaPurpose,
          prompt: typeof toolInput.prompt === "string" ? toolInput.prompt : undefined,
          platform: typeof toolInput.platform === "string" ? (toolInput.platform as Platform) : undefined,
        },
        { teamId, userId },
      );
    }

    case "trigger_voice_agent": {
      return new VoiceAgent().run(
        {
          teamId,
          contentAssetId: typeof toolInput.contentAssetId === "string" ? toolInput.contentAssetId : undefined,
          text: typeof toolInput.text === "string" ? toolInput.text : undefined,
          voiceId: typeof toolInput.voiceId === "string" ? toolInput.voiceId : undefined,
        },
        { teamId, userId },
      );
    }

    case "trigger_scheduling_agent": {
      return new SchedulingAgent().run(
        {
          teamId,
          contentAssetId: String(toolInput.contentAssetId),
          socialAccountId: String(toolInput.socialAccountId),
          preferredDate: typeof toolInput.preferredDate === "string" ? toolInput.preferredDate : undefined,
        },
        { teamId, userId },
      );
    }

    case "list_social_accounts": {
      return prisma.socialAccount.findMany({
        where: { teamId },
        select: { id: true, platform: true, handle: true, isActive: true },
      });
    }

    default:
      throw new Error(`Unknown tool: ${toolName}`);
  }
}
