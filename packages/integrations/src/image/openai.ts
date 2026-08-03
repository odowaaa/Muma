import OpenAI from "openai";
import { getEnv } from "@muma/config";
import type { ImageGenerateOptions, ImageGenerateResult, ImageProvider } from "./types";
import { ImageProviderError } from "./types";

const SUPPORTED_SIZES = [
  { size: "1024x1024", width: 1024, height: 1024 },
  { size: "1792x1024", width: 1792, height: 1024 },
  { size: "1024x1792", width: 1024, height: 1792 },
] as const;

function nearestSupportedSize(width = 1024, height = 1024) {
  const targetRatio = width / height;
  let best: (typeof SUPPORTED_SIZES)[number] = SUPPORTED_SIZES[0];
  for (const candidate of SUPPORTED_SIZES) {
    const bestDiff = Math.abs(best.width / best.height - targetRatio);
    const candidateDiff = Math.abs(candidate.width / candidate.height - targetRatio);
    if (candidateDiff < bestDiff) best = candidate;
  }
  return best;
}

export class OpenAIImageProvider implements ImageProvider {
  readonly name = "openai-images";
  private client: OpenAI;

  constructor(apiKey?: string) {
    const key = apiKey ?? getEnv().OPENAI_API_KEY;
    if (!key) {
      throw new ImageProviderError("openai-images", "OPENAI_API_KEY is not configured");
    }
    this.client = new OpenAI({ apiKey: key });
  }

  async generate({ prompt, width, height }: ImageGenerateOptions): Promise<ImageGenerateResult> {
    const target = nearestSupportedSize(width, height);

    try {
      const response = await this.client.images.generate({
        model: "dall-e-3",
        prompt,
        size: target.size,
        response_format: "b64_json",
        n: 1,
      });

      const b64 = response.data?.[0]?.b64_json;
      if (!b64) {
        throw new Error("OpenAI Images API returned no image data");
      }

      return {
        buffer: Buffer.from(b64, "base64"),
        contentType: "image/png",
        width: target.width,
        height: target.height,
      };
    } catch (error) {
      throw new ImageProviderError("openai-images", "image generation failed", error);
    }
  }
}
