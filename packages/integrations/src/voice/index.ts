import { ElevenLabsVoiceProvider } from "./elevenlabs";
import type { VoiceProvider } from "./types";

export * from "./types";
export { ElevenLabsVoiceProvider } from "./elevenlabs";

export type VoiceProviderName = "elevenlabs";

const cache = new Map<VoiceProviderName, VoiceProvider>();

export function getVoiceProvider(name: VoiceProviderName = "elevenlabs"): VoiceProvider {
  const cached = cache.get(name);
  if (cached) return cached;

  let provider: VoiceProvider;
  switch (name) {
    case "elevenlabs":
      provider = new ElevenLabsVoiceProvider();
      break;
  }

  cache.set(name, provider);
  return provider;
}
