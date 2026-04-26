import fs from "node:fs";
import { pipeline } from "node:stream/promises";
import type { VideoSocialConfig } from "../config.js";
import type { GenerateOptions, GeneratedVideo, VideoGenerator } from "../types.js";
import { resolveHiggsFieldApiKey } from "../config.js";

const API_BASE = "https://api.higgsfield.ai/v1";
const POLL_INTERVAL_MS = 5_000;
const MAX_POLLS = 72; // 6 minutes

type JobStatusResponse = {
  id: string;
  status: "pending" | "processing" | "completed" | "failed";
  output?: { video_url?: string };
  error?: string;
};

type CreateJobResponse = {
  id: string;
  status: string;
};

export class HiggsFieldGenerator implements VideoGenerator {
  private readonly config: VideoSocialConfig;

  constructor(config: VideoSocialConfig) {
    this.config = config;
  }

  async generate(opts: GenerateOptions): Promise<GeneratedVideo> {
    const apiKey = resolveHiggsFieldApiKey(this.config);
    if (!apiKey) {
      throw new Error(
        "HiggsField API key not configured. " +
          "Set HIGGSFIELD_API_KEY env var or run: openclaw config set plugins.ai-video-social.higgsfield.apiKey <key>",
      );
    }

    const headers = {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    };

    // Create video generation job
    const createResp = await fetch(`${API_BASE}/video/text-to-video`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        prompt: opts.prompt,
        duration: opts.durationSeconds ?? 5,
      }),
    });

    if (!createResp.ok) {
      const body = await createResp.text().catch(() => "");
      throw new Error(`HiggsField create failed (HTTP ${createResp.status}): ${body}`);
    }

    const createData = (await createResp.json()) as CreateJobResponse;
    const jobId = createData.id;
    if (!jobId) {
      throw new Error("HiggsField did not return a job ID");
    }

    // Poll until complete
    for (let poll = 0; poll < MAX_POLLS; poll++) {
      await sleep(POLL_INTERVAL_MS);

      const statusResp = await fetch(`${API_BASE}/video/${jobId}/status`, { headers });
      if (!statusResp.ok) continue;

      const status = (await statusResp.json()) as JobStatusResponse;

      if (status.status === "completed") {
        const videoUrl = status.output?.video_url;
        if (!videoUrl) {
          throw new Error("HiggsField job completed but returned no video URL");
        }

        const dlResp = await fetch(videoUrl);
        if (!dlResp.ok || !dlResp.body) {
          throw new Error(`Failed to download HiggsField video: HTTP ${dlResp.status}`);
        }

        const dest = fs.createWriteStream(opts.outputPath);
        await pipeline(dlResp.body as unknown as NodeJS.ReadableStream, dest);

        const stats = fs.statSync(opts.outputPath);
        return {
          path: opts.outputPath,
          mimeType: "video/mp4",
          sizeBytes: stats.size,
          generatorName: "higgsfield",
          durationSeconds: opts.durationSeconds,
        };
      }

      if (status.status === "failed") {
        throw new Error(`HiggsField job failed: ${status.error ?? "unknown reason"}`);
      }
    }

    throw new Error("HiggsField job timed out after 6 minutes");
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
