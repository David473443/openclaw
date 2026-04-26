import fs from "node:fs";
import { pipeline } from "node:stream/promises";
import type { VideoSocialConfig } from "../config.js";
import type { GenerateOptions, GeneratedVideo, VideoGenerator } from "../types.js";
import { resolveLumaApiKey } from "../config.js";

const POLL_INTERVAL_MS = 3_000;
const MAX_POLLS = 120; // 6 minutes

export class LumaGenerator implements VideoGenerator {
  private readonly config: VideoSocialConfig;

  constructor(config: VideoSocialConfig) {
    this.config = config;
  }

  async generate(opts: GenerateOptions): Promise<GeneratedVideo> {
    const apiKey = resolveLumaApiKey(this.config);
    if (!apiKey) {
      throw new Error(
        "Luma AI API key not configured. " +
          "Set LUMA_API_KEY env var or run: openclaw config set plugins.ai-video-social.luma.apiKey <key>\n" +
          "Get 30 free generations/month at: https://lumalabs.ai",
      );
    }

    // Lazy import to avoid loading if not needed
    const { default: LumaAI } = await import("lumaai");
    const luma = new LumaAI({ authToken: apiKey });

    const creation = await luma.generations.video.create({
      prompt: opts.prompt,
      aspect_ratio: "16:9",
      loop: false,
    });

    const genId = creation.id;
    if (!genId) {
      throw new Error("Luma AI did not return a generation ID");
    }

    // Poll until complete
    let generation = creation;
    for (let poll = 0; poll < MAX_POLLS; poll++) {
      if (generation.state === "completed") break;
      if (generation.state === "failed") {
        throw new Error(`Luma AI generation failed: ${generation.failure_reason ?? "unknown"}`);
      }
      await sleep(POLL_INTERVAL_MS);
      generation = await luma.generations.get(genId);
    }

    if (generation.state !== "completed") {
      throw new Error("Luma AI generation timed out after 6 minutes");
    }

    const videoUrl = generation.assets?.video;
    if (!videoUrl) {
      throw new Error("Luma AI generation completed but no video URL returned");
    }

    const dlResp = await fetch(videoUrl);
    if (!dlResp.ok || !dlResp.body) {
      throw new Error(`Failed to download Luma video: HTTP ${dlResp.status}`);
    }

    const dest = fs.createWriteStream(opts.outputPath);
    await pipeline(dlResp.body as unknown as NodeJS.ReadableStream, dest);

    const stats = fs.statSync(opts.outputPath);
    return {
      path: opts.outputPath,
      mimeType: "video/mp4",
      sizeBytes: stats.size,
      generatorName: "luma",
    };
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
