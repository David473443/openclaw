import fs from "node:fs";
import type { VideoSocialConfig } from "../config.js";
import type { PublishOptions, PublishResult, VideoPublisher } from "../types.js";
import { resolveYouTubeCredentials } from "../config.js";

export class YouTubePublisher implements VideoPublisher {
  readonly platform = "youtube" as const;
  private readonly config: VideoSocialConfig;

  constructor(config: VideoSocialConfig) {
    this.config = config;
  }

  async publish(videoPath: string, opts: PublishOptions): Promise<PublishResult> {
    const creds = resolveYouTubeCredentials(this.config);
    if (!creds) {
      return {
        platform: "youtube",
        success: false,
        error:
          "YouTube credentials not configured. Need clientId, clientSecret, refreshToken.\n" +
          "See: https://developers.google.com/youtube/v3/getting-started",
      };
    }

    try {
      const { google } = await import("googleapis");

      const auth = new google.auth.OAuth2(creds.clientId, creds.clientSecret);
      auth.setCredentials({ refresh_token: creds.refreshToken });

      const youtube = google.youtube({ version: "v3", auth });

      const res = await youtube.videos.insert({
        part: ["snippet", "status"],
        requestBody: {
          snippet: {
            title: opts.title,
            description: opts.description,
            tags: opts.tags,
            categoryId: "22",
          },
          status: { privacyStatus: "public" },
        },
        media: {
          body: fs.createReadStream(videoPath),
          mimeType: "video/mp4",
        },
      });

      const videoId = res.data.id;
      return {
        platform: "youtube",
        success: true,
        url: videoId ? `https://www.youtube.com/watch?v=${videoId}` : undefined,
      };
    } catch (err) {
      return {
        platform: "youtube",
        success: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }
}
