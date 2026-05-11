import fs from "node:fs";
import type { VideoSocialConfig } from "../config.js";
import type { PublishOptions, PublishResult, VideoPublisher } from "../types.js";
import { resolveTikTokToken } from "../config.js";

const TIKTOK_API = "https://open.tiktokapis.com/v2";
const STATUS_POLL_INTERVAL_MS = 5_000;
const MAX_STATUS_POLLS = 60;

type TikTokInitResponse = {
  data: { publish_id: string; upload_url: string };
  error: { code: string; message: string; log_id: string };
};

type TikTokStatusResponse = {
  data: { status: string; share_url?: string; fail_reason?: string };
  error: { code: string; message: string };
};

export class TikTokPublisher implements VideoPublisher {
  readonly platform = "tiktok" as const;
  private readonly config: VideoSocialConfig;

  constructor(config: VideoSocialConfig) {
    this.config = config;
  }

  async publish(videoPath: string, opts: PublishOptions): Promise<PublishResult> {
    const token = resolveTikTokToken(this.config);
    if (!token) {
      return {
        platform: "tiktok",
        success: false,
        error:
          "TikTok access token not configured. " +
          "Set TIKTOK_ACCESS_TOKEN env var or run: openclaw config set plugins.ai-video-social.tiktok.accessToken <token>",
      };
    }

    try {
      const fileBuffer = fs.readFileSync(videoPath);
      const fileSize = fileBuffer.byteLength;

      // Step 1: Init upload
      const initResp = await fetch(`${TIKTOK_API}/post/publish/video/init/`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json; charset=UTF-8",
        },
        body: JSON.stringify({
          post_info: {
            title: opts.title.slice(0, 150),
            disable_duet: false,
            disable_comment: false,
            disable_stitch: false,
            privacy_level: "PUBLIC_TO_EVERYONE",
          },
          source_info: {
            source: "FILE_UPLOAD",
            video_size: fileSize,
            chunk_size: fileSize,
            total_chunk_count: 1,
          },
        }),
      });

      if (!initResp.ok) {
        throw new Error(`TikTok init failed: HTTP ${initResp.status}`);
      }

      const initData = (await initResp.json()) as TikTokInitResponse;
      if (initData.error.code !== "ok") {
        throw new Error(`TikTok init error: ${initData.error.message}`);
      }

      const { publish_id, upload_url } = initData.data;

      // Step 2: Upload file as single chunk
      const uploadResp = await fetch(upload_url, {
        method: "PUT",
        headers: {
          "Content-Type": "video/mp4",
          "Content-Range": `bytes 0-${fileSize - 1}/${fileSize}`,
          "Content-Length": String(fileSize),
        },
        body: fileBuffer,
      });

      if (!uploadResp.ok) {
        throw new Error(`TikTok upload failed: HTTP ${uploadResp.status}`);
      }

      // Step 3: Poll publish status
      for (let i = 0; i < MAX_STATUS_POLLS; i++) {
        await sleep(STATUS_POLL_INTERVAL_MS);

        const statusResp = await fetch(`${TIKTOK_API}/post/publish/status/fetch/`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json; charset=UTF-8",
          },
          body: JSON.stringify({ publish_id }),
        });

        if (!statusResp.ok) continue;

        const statusData = (await statusResp.json()) as TikTokStatusResponse;
        if (statusData.data.status === "PUBLISH_COMPLETE") {
          return {
            platform: "tiktok",
            success: true,
            url: statusData.data.share_url,
          };
        }
        if (statusData.data.status === "FAILED") {
          throw new Error(`TikTok publish failed: ${statusData.data.fail_reason ?? "unknown"}`);
        }
      }

      throw new Error("TikTok publish timed out");
    } catch (err) {
      return {
        platform: "tiktok",
        success: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
