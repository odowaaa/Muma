import { getEnv } from "@muma/config";
import type { VoiceSynthesizeOptions, VoiceSynthesizeResult, VoiceProvider } from "./types";
import { VoiceProviderError } from "./types";

const API_BASE = "https://api.elevenlabs.io/v1";
/** ElevenLabs' well-known default "Rachel" voice, used when no voiceId is specified. */
const DEFAULT_VOICE_ID = "21m00Tcm4TlvDq8ikWAM";

export class ElevenLabsVoiceProvider implements VoiceProvider {
  readonly name = "elevenlabs";
  private apiKey: string;

  constructor(apiKey?: string) {
    const key = apiKey ?? getEnv().ELEVENLABS_API_KEY;
    if (!key) {
      throw new VoiceProviderError("elevenlabs", "ELEVENLABS_API_KEY is not configured");
    }
    this.apiKey = key;
  }

  async synthesize({ text, voiceId }: VoiceSynthesizeOptions): Promise<VoiceSynthesizeResult> {
    const response = await fetch(`${API_BASE}/text-to-speech/${voiceId ?? DEFAULT_VOICE_ID}`, {
      method: "POST",
      headers: {
        "xi-api-key": this.apiKey,
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
      },
      body: JSON.stringify({
        text,
        model_id: "eleven_multilingual_v2",
      }),
    });

    if (!response.ok) {
      const body = await response.text();
      throw new VoiceProviderError("elevenlabs", `text-to-speech request failed (${response.status}): ${body}`);
    }

    const arrayBuffer = await response.arrayBuffer();
    return { buffer: Buffer.from(arrayBuffer), contentType: "audio/mpeg" };
  }
}
