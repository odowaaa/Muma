import Anthropic from "@anthropic-ai/sdk";
import { getEnv } from "@muma/config";
import type { LLMCompleteOptions, LLMProvider } from "./types";
import { LLMProviderError } from "./types";

const DEFAULT_MODEL = "claude-sonnet-5";

export class AnthropicProvider implements LLMProvider {
  readonly name = "anthropic";
  private client: Anthropic;

  constructor(apiKey?: string) {
    const key = apiKey ?? getEnv().ANTHROPIC_API_KEY;
    if (!key) {
      throw new LLMProviderError("anthropic", "ANTHROPIC_API_KEY is not configured");
    }
    this.client = new Anthropic({ apiKey: key });
  }

  async complete({ messages, model, maxTokens, temperature }: LLMCompleteOptions): Promise<string> {
    const systemMessages = messages.filter((m) => m.role === "system").map((m) => m.content);
    const conversation = messages
      .filter((m) => m.role !== "system")
      .map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));

    try {
      const response = await this.client.messages.create({
        model: model ?? DEFAULT_MODEL,
        max_tokens: maxTokens ?? 2048,
        temperature: temperature ?? 0.7,
        system: systemMessages.length ? systemMessages.join("\n\n") : undefined,
        messages: conversation,
      });

      return response.content
        .filter((block): block is Anthropic.TextBlock => block.type === "text")
        .map((block) => block.text)
        .join("\n")
        .trim();
    } catch (error) {
      throw new LLMProviderError("anthropic", "chat completion failed", error);
    }
  }
}
