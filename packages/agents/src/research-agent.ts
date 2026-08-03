import { prisma } from "@muma/database";
import { getLLMProvider } from "@muma/integrations";
import {
  CONTENT_CATEGORY_VALUES,
  PLATFORM_VALUES,
  RESEARCH_TYPE_VALUES,
  type ResearchAgentInput,
  type ResearchAgentOutput,
  type ResearchFindingDraft,
} from "@muma/types";
import { BaseAgent, type AgentRunContext } from "./base-agent";
import { parseJsonResponse } from "./utils/parse-json-response";

const RESEARCH_TYPE_LABELS: Record<(typeof RESEARCH_TYPE_VALUES)[number], string> = {
  TRENDING_TOPIC: "trending topics worth creating content about right now",
  VIRAL_NEWS: "viral news stories relevant to the given focus topics",
  COMPETITOR_ANALYSIS: "notable moves/content patterns from competitors in this niche",
  REDDIT_DISCUSSION: "active Reddit discussions and community sentiment",
  VIRAL_HASHTAG: "hashtags currently performing well",
  VIRAL_KEYWORD: "high-intent search keywords worth targeting",
};

function buildPrompt(input: Required<Pick<ResearchAgentInput, "focusTopics">> & { types: string[]; limitPerType: number }) {
  return `You are the Research Agent for an AI social media automation platform.

Focus topics/niches: ${input.focusTopics.join(", ") || "general trending content"}

For EACH of the following research types, produce up to ${input.limitPerType} findings:
${input.types.map((t) => `- ${t}: ${RESEARCH_TYPE_LABELS[t as keyof typeof RESEARCH_TYPE_LABELS]}`).join("\n")}

Respond with ONLY a JSON array (no prose, no markdown fences) where each item has this shape:
{
  "type": one of [${RESEARCH_TYPE_VALUES.join(", ")}],
  "topic": short topic/title string,
  "summary": 1-3 sentence summary of why this matters right now,
  "sourceUrl": a plausible source URL if applicable, or omit,
  "platform": one of [${PLATFORM_VALUES.join(", ")}] if the finding is platform-specific, or omit,
  "category": one of [${CONTENT_CATEGORY_VALUES.join(", ")}] if it maps to a content category, or omit,
  "score": a number 0-1 estimating how promising this is for content creation
}`;
}

function isValidEnum<T extends readonly string[]>(values: T, value: unknown): value is T[number] {
  return typeof value === "string" && (values as readonly string[]).includes(value);
}

export class ResearchAgent extends BaseAgent<ResearchAgentInput, ResearchAgentOutput> {
  protected readonly agentType = "RESEARCH" as const;

  protected async execute(input: ResearchAgentInput, _context: AgentRunContext): Promise<ResearchAgentOutput> {
    const types = input.types?.length ? input.types : [...RESEARCH_TYPE_VALUES];
    const limitPerType = input.limitPerType ?? 5;

    const llm = getLLMProvider("anthropic");
    const raw = await llm.complete({
      messages: [
        { role: "system", content: "You are a meticulous social media trend researcher. Output strict JSON only." },
        { role: "user", content: buildPrompt({ focusTopics: input.focusTopics, types, limitPerType }) },
      ],
      maxTokens: 4096,
    });

    const parsed = parseJsonResponse<unknown[]>(raw);
    const findings: ResearchFindingDraft[] = parsed
      .filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null)
      .filter((item) => isValidEnum(RESEARCH_TYPE_VALUES, item.type))
      .map((item) => ({
        type: item.type as ResearchFindingDraft["type"],
        topic: String(item.topic ?? "").slice(0, 300),
        summary: String(item.summary ?? "").slice(0, 2000),
        sourceUrl: typeof item.sourceUrl === "string" ? item.sourceUrl : undefined,
        platform: isValidEnum(PLATFORM_VALUES, item.platform) ? item.platform : undefined,
        category: isValidEnum(CONTENT_CATEGORY_VALUES, item.category) ? item.category : undefined,
        score: typeof item.score === "number" ? Math.max(0, Math.min(1, item.score)) : 0.5,
      }))
      .filter((finding) => finding.topic.length > 0);

    if (findings.length > 0) {
      await prisma.researchFinding.createMany({
        data: findings.map((finding) => ({
          teamId: input.teamId,
          type: finding.type,
          topic: finding.topic,
          summary: finding.summary,
          sourceUrl: finding.sourceUrl,
          platform: finding.platform,
          category: finding.category,
          score: finding.score,
        })),
      });
    }

    return { findings };
  }
}
