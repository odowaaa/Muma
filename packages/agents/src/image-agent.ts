import { randomUUID } from "node:crypto";
import { prisma } from "@muma/database";
import { getImageProvider, getStorageProvider } from "@muma/integrations";
import type { ImageAgentInput, ImageAgentOutput, MediaPurpose } from "@muma/types";
import { BaseAgent, type AgentRunContext } from "./base-agent";

const PURPOSE_DIMENSIONS: Record<MediaPurpose, { width: number; height: number }> = {
  THUMBNAIL: { width: 1792, height: 1024 },
  FEED_POST: { width: 1024, height: 1024 },
  CAROUSEL_SLIDE: { width: 1024, height: 1024 },
  INFOGRAPHIC: { width: 1024, height: 1792 },
  QUOTE_CARD: { width: 1024, height: 1024 },
  ILLUSTRATION: { width: 1024, height: 1024 },
  SHORT_VIDEO: { width: 1024, height: 1792 },
  LONG_VIDEO: { width: 1792, height: 1024 },
  VOICEOVER: { width: 1024, height: 1024 },
  BACKGROUND_MUSIC: { width: 1024, height: 1024 },
};

const PURPOSE_STYLE_GUIDANCE: Record<MediaPurpose, string> = {
  THUMBNAIL: "a bold, high-contrast YouTube thumbnail with a clear focal subject and room for large text overlay",
  FEED_POST: "a clean, scroll-stopping social media feed image",
  CAROUSEL_SLIDE: "one slide of a cohesive multi-slide carousel, consistent visual style, minimal text",
  INFOGRAPHIC: "a clear, organized infographic-style illustration with visual hierarchy",
  QUOTE_CARD: "a minimal, elegant quote-card background suitable for overlaying text",
  ILLUSTRATION: "a polished digital illustration",
  SHORT_VIDEO: "a vertical key frame suitable as a short-form video cover",
  LONG_VIDEO: "a cinematic widescreen key frame",
  VOICEOVER: "an abstract audio waveform cover image",
  BACKGROUND_MUSIC: "an abstract audio waveform cover image",
};

export class ImageAgent extends BaseAgent<ImageAgentInput, ImageAgentOutput> {
  protected readonly agentType = "IMAGE" as const;

  protected async execute(input: ImageAgentInput, _context: AgentRunContext): Promise<ImageAgentOutput> {
    let prompt = input.prompt;

    if (!prompt && input.contentAssetId) {
      const asset = await prisma.contentAsset.findUniqueOrThrow({ where: { id: input.contentAssetId } });
      prompt = `${asset.title ?? asset.body.slice(0, 80)} — ${asset.body.slice(0, 300)}`;
    }

    if (!prompt) {
      throw new Error("ImageAgent requires either `prompt` or `contentAssetId`");
    }

    const { width, height } = PURPOSE_DIMENSIONS[input.purpose];
    const fullPrompt = `Generate ${PURPOSE_STYLE_GUIDANCE[input.purpose]} for social media${
      input.platform ? ` on ${input.platform}` : ""
    }. Subject/context: ${prompt}`;

    const provider = getImageProvider("openai");
    const result = await provider.generate({ prompt: fullPrompt, width, height });

    const storage = getStorageProvider();
    const key = `images/${input.teamId}/${randomUUID()}.png`;
    const stored = await storage.upload(key, result.buffer, result.contentType);

    const mediaAsset = await prisma.mediaAsset.create({
      data: {
        teamId: input.teamId,
        contentAssetId: input.contentAssetId,
        type: "IMAGE",
        purpose: input.purpose,
        url: stored.url,
        storageKey: stored.key,
        width: result.width,
        height: result.height,
      },
    });

    return { mediaAssetId: mediaAsset.id, url: stored.url, width: result.width, height: result.height };
  }
}
