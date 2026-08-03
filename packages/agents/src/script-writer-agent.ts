import { prisma } from "@muma/database";
import { getLLMProvider } from "@muma/integrations";
import type { Platform, ScriptWriterAgentInput, ScriptWriterAgentOutput } from "@muma/types";
import { BaseAgent, type AgentRunContext } from "./base-agent";
import { parseJsonResponse } from "./utils/parse-json-response";

const PLATFORM_FORMAT_GUIDANCE: Record<Platform, string> = {
  YOUTUBE: "A full YouTube video script (8-12 minutes spoken): hook in the first 15 seconds, clear sections, a call to action to subscribe near the end.",
  YOUTUBE_SHORTS: "A YouTube Shorts script under 60 seconds: fast hook in the first line, punchy delivery, one core idea, strong CTA.",
  TIKTOK: "A TikTok script under 60 seconds: pattern-interrupt hook, casual tone, trend-aware language, strong CTA to comment/follow.",
  INSTAGRAM: "An Instagram caption: engaging first line (shows before 'more'), short paragraphs, emojis used sparingly, CTA, then hashtags.",
  FACEBOOK: "A Facebook post: conversational, 2-4 short paragraphs, ends with a question to drive comments.",
  THREADS: "A Threads post under 500 characters: punchy, conversational, one clear idea.",
  X: "An X (Twitter) post under 280 characters, or a numbered thread (max 7 tweets) if the idea needs more room.",
  LINKEDIN: "A LinkedIn article/post: professional but personable tone, a strong opening line, whitespace between short paragraphs, a takeaway, and a discussion-prompting CTA.",
  PINTEREST: "A Pinterest pin description: keyword-rich, benefit-driven, under 500 characters.",
  TELEGRAM: "A Telegram channel post: direct, informative, can use light markdown formatting.",
  WHATSAPP: "A WhatsApp channel update: short, direct, personal tone.",
  DISCORD: "A Discord community announcement: friendly, uses the community's casual tone, clear call to action.",
};

function buildPrompt(input: ScriptWriterAgentInput): string {
  return `You are the Script Writer Agent for an AI social media automation platform.

Write content for platform: ${input.platform}
Category: ${input.category}
Title/idea: ${input.title}
${input.brief ? `Creative brief: ${input.brief}` : ""}

Format requirements: ${PLATFORM_FORMAT_GUIDANCE[input.platform]}

Optimize for engagement: strong hook, clear value, natural language (not robotic), and a call to action appropriate for the platform.

Respond with ONLY a JSON object (no prose, no markdown fences) with this shape:
{
  "title": a refined, punchy title (can differ from the input title),
  "body": the full script/caption/post text,
  "hashtags": an array of 3-8 relevant hashtags without the # symbol
}`;
}

export class ScriptWriterAgent extends BaseAgent<ScriptWriterAgentInput, ScriptWriterAgentOutput> {
  protected readonly agentType = "SCRIPT_WRITER" as const;

  protected async execute(
    input: ScriptWriterAgentInput,
    _context: AgentRunContext,
  ): Promise<ScriptWriterAgentOutput> {
    const llm = getLLMProvider("anthropic");
    const raw = await llm.complete({
      messages: [
        {
          role: "system",
          content: "You are an expert social media copywriter and scriptwriter. Output strict JSON only.",
        },
        { role: "user", content: buildPrompt(input) },
      ],
      maxTokens: 4096,
    });

    const parsed = parseJsonResponse<{ title?: unknown; body?: unknown; hashtags?: unknown }>(raw);

    const output: ScriptWriterAgentOutput = {
      title: typeof parsed.title === "string" ? parsed.title : input.title,
      body: typeof parsed.body === "string" ? parsed.body : "",
      hashtags: Array.isArray(parsed.hashtags) ? parsed.hashtags.filter((h): h is string => typeof h === "string") : [],
    };

    if (!output.body) {
      throw new Error("Script Writer Agent produced an empty body");
    }

    const assetType = input.platform === "X" ? "POST_COPY" : input.platform === "YOUTUBE_SHORTS" ? "SHORT_SCRIPT" : input.platform === "YOUTUBE" ? "SCRIPT" : "CAPTION";

    await prisma.contentAsset.create({
      data: {
        teamId: input.teamId,
        contentPlanItemId: input.contentPlanItemId,
        type: assetType,
        platform: input.platform,
        title: output.title,
        body: output.body,
        hashtags: output.hashtags,
      },
    });

    await prisma.contentPlanItem.update({
      where: { id: input.contentPlanItemId },
      data: { status: "DRAFT" },
    });

    return output;
  }
}
