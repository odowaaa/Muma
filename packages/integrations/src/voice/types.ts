export interface VoiceSynthesizeOptions {
  text: string;
  voiceId?: string;
}

export interface VoiceSynthesizeResult {
  buffer: Buffer;
  contentType: string;
}

/** Provider-agnostic text-to-speech contract (ElevenLabs, Cartesia, ...). */
export interface VoiceProvider {
  readonly name: string;
  synthesize(options: VoiceSynthesizeOptions): Promise<VoiceSynthesizeResult>;
}

export class VoiceProviderError extends Error {
  constructor(
    public readonly provider: string,
    message: string,
    public readonly cause?: unknown,
  ) {
    super(`[${provider}] ${message}`);
    this.name = "VoiceProviderError";
  }
}
