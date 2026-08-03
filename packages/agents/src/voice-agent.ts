import { randomUUID } from "node:crypto";
import { prisma } from "@muma/database";
import { getStorageProvider, getVoiceProvider } from "@muma/integrations";
import type { VoiceAgentInput, VoiceAgentOutput } from "@muma/types";
import { BaseAgent, type AgentRunContext } from "./base-agent";

const WORDS_PER_MINUTE = 150;

export class VoiceAgent extends BaseAgent<VoiceAgentInput, VoiceAgentOutput> {
  protected readonly agentType = "VOICE" as const;

  protected async execute(input: VoiceAgentInput, _context: AgentRunContext): Promise<VoiceAgentOutput> {
    let text = input.text;

    if (!text && input.contentAssetId) {
      const asset = await prisma.contentAsset.findUniqueOrThrow({ where: { id: input.contentAssetId } });
      text = asset.body;
    }

    if (!text) {
      throw new Error("VoiceAgent requires either `text` or `contentAssetId`");
    }

    const provider = getVoiceProvider("elevenlabs");
    const result = await provider.synthesize({ text, voiceId: input.voiceId });

    const storage = getStorageProvider();
    const key = `audio/${input.teamId}/${randomUUID()}.mp3`;
    const stored = await storage.upload(key, result.buffer, result.contentType);

    // ElevenLabs doesn't return audio duration; estimate from word count rather than
    // decoding the MP3, which is close enough for scheduling/UI display purposes.
    const wordCount = text.trim().split(/\s+/).filter(Boolean).length;
    const durationSeconds = Math.round((wordCount / WORDS_PER_MINUTE) * 60);

    const mediaAsset = await prisma.mediaAsset.create({
      data: {
        teamId: input.teamId,
        contentAssetId: input.contentAssetId,
        type: "AUDIO",
        purpose: "VOICEOVER",
        url: stored.url,
        storageKey: stored.key,
        durationSeconds,
      },
    });

    return { mediaAssetId: mediaAsset.id, url: stored.url, durationSeconds };
  }
}
