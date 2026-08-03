export interface ImageGenerateOptions {
  prompt: string;
  /** Desired pixel dimensions; the provider maps these to its nearest supported size. */
  width?: number;
  height?: number;
}

export interface ImageGenerateResult {
  buffer: Buffer;
  contentType: string;
  width: number;
  height: number;
}

/** Provider-agnostic image generation contract (OpenAI Images, Stability/Flux, ...). */
export interface ImageProvider {
  readonly name: string;
  generate(options: ImageGenerateOptions): Promise<ImageGenerateResult>;
}

export class ImageProviderError extends Error {
  constructor(
    public readonly provider: string,
    message: string,
    public readonly cause?: unknown,
  ) {
    super(`[${provider}] ${message}`);
    this.name = "ImageProviderError";
  }
}
