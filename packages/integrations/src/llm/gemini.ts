import { GoogleGenerativeAI } from "@google/generative-ai";
import { getEnv } from "@muma/config";
import type { LLMCompleteOptions, LLMProvider } from "./types";
import { LLMProviderError } from "./types";

const DEFAULT_MODEL = "gemini-1.5-pro";

export class GeminiProvider implements LLMProvider {
  readonly name = "gemini";
  private client: GoogleGenerativeAI;

  constructor(apiKey?: string) {
    const key = apiKey ?? getEnv().GOOGLE_GEMINI_API_KEY;
    if (!key) {
      throw new LLMProviderError("gemini", "GOOGLE_GEMINI_API_KEY is not configured");
    }
    this.client = new GoogleGenerativeAI(key);
  }

  async complete({ messages, model, maxTokens, temperature }: LLMCompleteOptions): Promise<string> {
    const systemInstruction = messages
      .filter((m) => m.role === "system")
      .map((m) => m.content)
      .join("\n\n");

    const genModel = this.client.getGenerativeModel({
      model: model ?? DEFAULT_MODEL,
      systemInstruction: systemInstruction || undefined,
      generationConfig: {
        maxOutputTokens: maxTokens ?? 2048,
        temperature: temperature ?? 0.7,
      },
    });

    const history = messages
      .filter((m) => m.role !== "system")
      .slice(0, -1)
      .map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] }));

    const lastMessage = messages.filter((m) => m.role !== "system").at(-1);
    if (!lastMessage) {
      throw new LLMProviderError("gemini", "at least one user/assistant message is required");
    }

    try {
      const chat = genModel.startChat({ history });
      const result = await chat.sendMessage(lastMessage.content);
      return result.response.text().trim();
    } catch (error) {
      throw new LLMProviderError("gemini", "chat completion failed", error);
    }
  }
}
