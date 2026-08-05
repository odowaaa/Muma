import { prisma } from "@muma/database";
import { getLLMProvider } from "@muma/integrations";
import {
  CONTENT_CATEGORY_VALUES,
  type ContentPlanItemDraft,
  type ContentPlanningAgentInput,
  type ContentPlanningAgentOutput,
  type Platform,
} from "@muma/types";
import { BaseAgent, type AgentRunContext } from "./base-agent";
import { parseJsonResponse } from "./utils/parse-json-response";

function buildPrompt(
  input: ContentPlanningAgentInput,
  researchContext: { topic: string; summary: string; category: string | null; findingId: string }[],
  learnings: string[],
) {
  const postsPerPlatformPerDay = input.postsPerPlatformPerDay ?? 1;

  return `You are the Content Planning Agent for an AI social media automation platform.

Plan a content calendar from ${input.startDate} to ${input.endDate} for these platforms: ${input.platforms.join(", ")}.
Target roughly ${postsPerPlatformPerDay} post(s) per platform per day.

Recent research findings to draw inspiration from (reference by findingId when relevant):
${researchContext.length ? researchContext.map((r) => `- [${r.findingId}] (${r.category ?? "uncategorized"}) ${r.topic}: ${r.summary}`).join("\n") : "(none available — use general evergreen ideas for the categories below)"}

What has actually performed well so far (from the Learning Agent — weight these when choosing categories, platforms, and timing):
${learnings.length ? learnings.map((l) => `- ${l}`).join("\n") : "(no performance data yet — this is an early calendar, so use balanced general-purpose choices)"}

Content categories to draw from: ${CONTENT_CATEGORY_VALUES.join(", ")}.

Respond with ONLY a JSON array (no prose, no markdown fences) where each item has this shape:
{
  "title": short content idea title,
  "category": one of [${CONTENT_CATEGORY_VALUES.join(", ")}],
  "platform": the target platform (must be one of the requested platforms),
  "plannedDate": ISO date (YYYY-MM-DD) within the requested range,
  "notes": optional short creative direction,
  "researchFindingId": the findingId string this was inspired by, or omit if none
}`;
}

function isValidCategory(value: unknown): value is (typeof CONTENT_CATEGORY_VALUES)[number] {
  return typeof value === "string" && (CONTENT_CATEGORY_VALUES as readonly string[]).includes(value);
}

function isValidPlatform(value: unknown, allowed: Set<Platform>): value is Platform {
  return typeof value === "string" && allowed.has(value as Platform);
}

export class ContentPlanningAgent extends BaseAgent<ContentPlanningAgentInput, ContentPlanningAgentOutput> {
  protected readonly agentType = "CONTENT_PLANNING" as const;

  protected async execute(
    input: ContentPlanningAgentInput,
    _context: AgentRunContext,
  ): Promise<ContentPlanningAgentOutput> {
    const findings = input.researchFindingIds?.length
      ? await prisma.researchFinding.findMany({ where: { id: { in: input.researchFindingIds } } })
      : await prisma.researchFinding.findMany({
          where: { teamId: input.teamId },
          orderBy: { discoveredAt: "desc" },
          take: 20,
        });

    const researchContext = findings.map((f) => ({
      findingId: f.id,
      topic: f.topic,
      summary: f.summary,
      category: f.category,
    }));

    const insights = await prisma.performanceInsight.findMany({
      where: { teamId: input.teamId, confidence: { gte: 0.2 } },
      orderBy: [{ category: "asc" }, { platform: "asc" }, { generatedAt: "desc" }],
      distinct: ["category", "platform"],
      take: 10,
    });
    const learnings = insights.map((i) => i.insight);

    const llm = getLLMProvider("anthropic");
    const raw = await llm.complete({
      messages: [
        {
          role: "system",
          content: "You are a strategic social media content planner. Output strict JSON only.",
        },
        { role: "user", content: buildPrompt(input, researchContext, learnings) },
      ],
      maxTokens: 4096,
    });

    const parsed = parseJsonResponse<unknown[]>(raw);
    const validFindingIds = new Set(findings.map((f) => f.id));
    const validPlatforms = new Set(input.platforms);

    const items: ContentPlanItemDraft[] = parsed
      .filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null)
      .filter((item) => isValidCategory(item.category) && isValidPlatform(item.platform, validPlatforms))
      .map((item) => ({
        title: String(item.title ?? "").slice(0, 300),
        category: item.category as ContentPlanItemDraft["category"],
        platform: item.platform as ContentPlanItemDraft["platform"],
        plannedDate: String(item.plannedDate ?? input.startDate),
        notes: typeof item.notes === "string" ? item.notes : undefined,
        researchFindingId:
          typeof item.researchFindingId === "string" && validFindingIds.has(item.researchFindingId)
            ? item.researchFindingId
            : undefined,
      }))
      .filter((item) => item.title.length > 0);

    if (items.length > 0) {
      await prisma.contentPlanItem.createMany({
        data: items.map((item) => ({
          teamId: input.teamId,
          researchFindingId: item.researchFindingId,
          title: item.title,
          category: item.category,
          platform: item.platform,
          plannedDate: new Date(item.plannedDate),
          notes: item.notes,
        })),
      });
    }

    return { items };
  }
}
