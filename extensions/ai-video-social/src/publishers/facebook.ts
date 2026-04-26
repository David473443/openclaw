import fs from "node:fs";
import type { VideoSocialConfig } from "../config.js";
import type { PublishOptions, PublishResult, VideoPublisher } from "../types.js";
import { resolveFacebookCredentials } from "../config.js";

const GRAPH_API = "https://graph.facebook.com/v19.0";
const CHUNK_SIZE = 5 * 1024 * 1024; // 5 MB

type StartUploadResponse = {
  upload_session_id: string;
  video_id: string;
  start_offset: string;
  end_offset: string;
};

type TransferResponse = {
  start_offset: string;
  end_offset: string;
};

type FinishResponse = {
  success: boolean;
  id?: string;
};

export class FacebookPublisher implements VideoPublisher {
  readonly platform = "facebook" as const;
  private readonly config: VideoSocialConfig;

  constructor(config: VideoSocialConfig) {
    this.config = config;
  }

  async publish(videoPath: string, opts: PublishOptions): Promise<PublishResult> {
    const creds = resolveFacebookCredentials(this.config);
    if (!creds) {
      return {
        platform: "facebook",
        success: false,
        error:
          "Facebook credentials not configured. Need pageAccessToken and pageId.\n" +
          "See: https://developers.facebook.com/docs/video-api/guides/publishing/",
      };
    }

    try {
      const { pageId, pageAccessToken } = creds;
      const fileBuffer = fs.readFileSync(videoPath);
      const fileSize = fileBuffer.byteLength;

      // Step 1: Start upload session
      const startForm = new URLSearchParams({
        upload_phase: "start",
        file_size: String(fileSize),
        access_token: pageAccessToken,
      });

      const startResp = await fetch(`${GRAPH_API}/${pageId}/videos`, {
        method: "POST",
        body: startForm,
      });

      if (!startResp.ok) {
        throw new Error(`Facebook upload start failed: HTTP ${startResp.status}`);
      }

      const startData = (await startResp.json()) as StartUploadResponse;
      const { upload_session_id } = startData;
      let startOffset = Number.parseInt(startData.start_offset, 10);
      let endOffset = Number.parseInt(startData.end_offset, 10);

      // Step 2: Transfer chunks
      while (startOffset < fileSize) {
        const chunk = fileBuffer.subarray(startOffset, endOffset);
        const chunkForm = new FormData();
        chunkForm.append("upload_phase", "transfer");
        chunkForm.append("upload_session_id", upload_session_id);
        chunkForm.append("start_offset", String(startOffset));
        chunkForm.append("access_token", pageAccessToken);
        chunkForm.append("video_file_chunk", new Blob([chunk], { type: "video/mp4" }));

        const chunkResp = await fetch(`${GRAPH_API}/${pageId}/videos`, {
          method: "POST",
          body: chunkForm,
        });

        if (!chunkResp.ok) {
          throw new Error(`Facebook chunk upload failed: HTTP ${chunkResp.status}`);
        }

        const chunkData = (await chunkResp.json()) as TransferResponse;
        startOffset = Number.parseInt(chunkData.start_offset, 10);
        endOffset = Number.parseInt(chunkData.end_offset, 10);
      }

      // Step 3: Finish upload
      const finishForm = new URLSearchParams({
        upload_phase: "finish",
        upload_session_id,
        access_token: pageAccessToken,
        title: opts.title,
        description: opts.description,
      });

      const finishResp = await fetch(`${GRAPH_API}/${pageId}/videos`, {
        method: "POST",
        body: finishForm,
      });

      if (!finishResp.ok) {
        throw new Error(`Facebook upload finish failed: HTTP ${finishResp.status}`);
      }

      const finishData = (await finishResp.json()) as FinishResponse;
      return {
        platform: "facebook",
        success: finishData.success,
        url: finishData.id ? `https://www.facebook.com/video/${finishData.id}` : undefined,
      };
    } catch (err) {
      return {
        platform: "facebook",
        success: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }
}
