import { HfInference } from "@huggingface/inference";
import fs from "node:fs";
import type { VideoSocialConfig } from "../config.js";
import type { GenerateOptions, GeneratedVideo, VideoGenerator } from "../types.js";
import { resolveHuggingFaceToken } from "../config.js";

const DEFAULT_MODEL = "ali-vilab/text-to-video-ms-1.7b";

export class HuggingFaceGenerator implements VideoGenerator {
  private readonly config: VideoSocialConfig;

  constructor(config: VideoSocialConfig) {
    this.config = config;
  }

  async generate(opts: GenerateOptions): Promise<GeneratedVideo> {
    const token = resolveHuggingFaceToken(this.config);
    if (!token) {
      throw new Error(
        "HuggingFace token not configured. " +
          "Set HF_API_KEY env var or run: openclaw config set plugins.ai-video-social.huggingface.token <your-token>\n" +
          "Get a free token at: https://huggingface.co/settings/tokens",
      );
    }

    const model = opts.model ?? this.config.huggingface?.model ?? DEFAULT_MODEL;
    const hf = new HfInference(token);

    const blob = await hf.textToVideo({ model, inputs: opts.prompt });
    const buffer = Buffer.from(await blob.arrayBuffer());
    fs.writeFileSync(opts.outputPath, buffer);

    const stats = fs.statSync(opts.outputPath);
    return {
      path: opts.outputPath,
      mimeType: "video/mp4",
      sizeBytes: stats.size,
      generatorName: "hf",
    };
  }
}
