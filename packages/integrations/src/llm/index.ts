import { AnthropicProvider } from "./anthropic";
import { OpenAIProvider } from "./openai";
import { GeminiProvider } from "./gemini";
import type { LLMProvider } from "./types";

export * from "./types";
export { AnthropicProvider } from "./anthropic";
export { OpenAIProvider } from "./openai";
export { GeminiProvider } from "./gemini";

export type LLMProviderName = "anthropic" | "openai" | "gemini";

const cache = new Map<LLMProviderName, LLMProvider>();

/** Returns a memoized provider instance so API clients aren't re-created per call. */
export function getLLMProvider(name: LLMProviderName): LLMProvider {
  const cached = cache.get(name);
  if (cached) return cached;

  let provider: LLMProvider;
  switch (name) {
    case "anthropic":
      provider = new AnthropicProvider();
      break;
    case "openai":
      provider = new OpenAIProvider();
      break;
    case "gemini":
      provider = new GeminiProvider();
      break;
  }

  cache.set(name, provider);
  return provider;
}
