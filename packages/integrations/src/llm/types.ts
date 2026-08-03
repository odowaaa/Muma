export interface LLMMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface LLMCompleteOptions {
  messages: LLMMessage[];
  /** Overrides the provider's default model. */
  model?: string;
  maxTokens?: number;
  temperature?: number;
}

/**
 * Provider-agnostic chat completion contract. Every LLM provider (Claude,
 * OpenAI, Gemini, local models) implements this so agents never depend on a
 * specific vendor SDK directly.
 */
export interface LLMProvider {
  readonly name: string;
  complete(options: LLMCompleteOptions): Promise<string>;
}

export class LLMProviderError extends Error {
  constructor(
    public readonly provider: string,
    message: string,
    public readonly cause?: unknown,
  ) {
    super(`[${provider}] ${message}`);
    this.name = "LLMProviderError";
  }
}
