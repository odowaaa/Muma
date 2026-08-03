import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { getEnv } from "@muma/config";
import { prisma } from "@muma/database";
import { requireCurrentTeam } from "@/lib/current-team";
import { CHAT_TOOLS, executeTool } from "@/lib/chat-tools";
import { enforceRateLimit } from "@/lib/rate-limit";

const SYSTEM_PROMPT = `You are the AI Chat Assistant embedded in the Muma social media automation dashboard.
You can call tools to research trends, plan content calendars, write scripts/captions, generate images/
voiceovers, schedule posts, and inspect scheduled posts and analytics. Prefer calling a tool over guessing
when the user asks for an action (e.g. "generate five YouTube Shorts", "create a thumbnail", "schedule
tomorrow's posts", "show analytics"). If a tool needs an id you don't have (contentPlanItemId,
contentAssetId, socialAccountId), call list_content_plan / list_social_accounts first to find one.
Video generation and direct publishing to platforms beyond X are not available yet — say so plainly if
asked. Keep replies concise and concrete.`;

const MAX_TOOL_ITERATIONS = 4;

export async function POST(request: Request) {
  const { team, user } = await requireCurrentTeam();

  const limited = await enforceRateLimit(`${team.id}:chat`);
  if (limited) return limited;

  const { message } = (await request.json()) as { message?: string };

  if (!message || typeof message !== "string") {
    return NextResponse.json({ error: "message is required" }, { status: 400 });
  }

  const env = getEnv();
  if (!env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ error: "ANTHROPIC_API_KEY is not configured" }, { status: 503 });
  }

  await prisma.chatMessage.create({
    data: { teamId: team.id, userId: user.id, role: "user", content: message },
  });

  const history = await prisma.chatMessage.findMany({
    where: { teamId: team.id },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  const messages: Anthropic.MessageParam[] = history
    .reverse()
    .filter((m) => m.role === "user" || m.role === "assistant")
    .map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));

  const toolCallLog: { tool: string; input: unknown; output: unknown }[] = [];
  let finalText = "";

  for (let iteration = 0; iteration < MAX_TOOL_ITERATIONS; iteration++) {
    const response = await client.messages.create({
      model: "claude-sonnet-5",
      max_tokens: 2048,
      system: SYSTEM_PROMPT,
      tools: CHAT_TOOLS,
      messages,
    });

    const toolUseBlocks = response.content.filter(
      (block): block is Anthropic.ToolUseBlock => block.type === "tool_use",
    );

    if (toolUseBlocks.length === 0) {
      finalText = response.content
        .filter((block): block is Anthropic.TextBlock => block.type === "text")
        .map((b) => b.text)
        .join("\n");
      break;
    }

    messages.push({ role: "assistant", content: response.content });

    const toolResults: Anthropic.ToolResultBlockParam[] = [];
    for (const toolUse of toolUseBlocks) {
      try {
        const output = await executeTool(toolUse.name, toolUse.input as Record<string, unknown>, team.id, user.id);
        toolCallLog.push({ tool: toolUse.name, input: toolUse.input, output });
        toolResults.push({
          type: "tool_result",
          tool_use_id: toolUse.id,
          content: JSON.stringify(output).slice(0, 8000),
        });
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        toolCallLog.push({ tool: toolUse.name, input: toolUse.input, output: { error: errorMessage } });
        toolResults.push({
          type: "tool_result",
          tool_use_id: toolUse.id,
          content: `Error: ${errorMessage}`,
          is_error: true,
        });
      }
    }

    messages.push({ role: "user", content: toolResults });
  }

  if (!finalText) {
    finalText = "I ran into trouble completing that request after several tool calls. Please try rephrasing.";
  }

  await prisma.chatMessage.create({
    data: {
      teamId: team.id,
      userId: user.id,
      role: "assistant",
      content: finalText,
      toolCalls: toolCallLog.length ? JSON.parse(JSON.stringify(toolCallLog)) : undefined,
    },
  });

  return NextResponse.json({ reply: finalText, toolCalls: toolCallLog });
}
