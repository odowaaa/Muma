import OpenAI from "openai";
import { getEnv } from "@muma/config";
import type { LLMCompleteOptions, LLMProvider } from "./types";
import { LLMProviderError } from "./types";

const DEFAULT_MODEL = "gpt-4o";

export class OpenAIProvider implements LLMProvider {
  readonly name = "openai";
  private client: OpenAI;

  constructor(apiKey?: string) {
    const key = apiKey ?? getEnv().OPENAI_API_KEY;
    if (!key) {
      throw new LLMProviderError("openai", "OPENAI_API_KEY is not configured");
    }
    this.client = new OpenAI({ apiKey: key });
  }

  async complete({ messages, model, maxTokens, temperature }: LLMCompleteOptions): Promise<string> {
    try {
      const response = await this.client.chat.completions.create({
        model: model ?? DEFAULT_MODEL,
        max_tokens: maxTokens ?? 2048,
        temperature: temperature ?? 0.7,
        messages: messages.map((m) => ({ role: m.role, content: m.content })),
      });

      return response.choices[0]?.message?.content?.trim() ?? "";
    } catch (error) {
      throw new LLMProviderError("openai", "chat completion failed", error);
    }
  }
}
