import { OpenAIImageProvider } from "./openai";
import type { ImageProvider } from "./types";

export * from "./types";
export { OpenAIImageProvider } from "./openai";

export type ImageProviderName = "openai";

const cache = new Map<ImageProviderName, ImageProvider>();

export function getImageProvider(name: ImageProviderName = "openai"): ImageProvider {
  const cached = cache.get(name);
  if (cached) return cached;

  let provider: ImageProvider;
  switch (name) {
    case "openai":
      provider = new OpenAIImageProvider();
      break;
  }

  cache.set(name, provider);
  return provider;
}
