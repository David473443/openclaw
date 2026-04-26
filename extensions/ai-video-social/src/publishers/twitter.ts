import type { VideoSocialConfig } from "../config.js";
import type { PublishOptions, PublishResult, VideoPublisher } from "../types.js";
import { resolveTwitterCredentials } from "../config.js";

export class TwitterPublisher implements VideoPublisher {
  readonly platform = "twitter" as const;
  private readonly config: VideoSocialConfig;

  constructor(config: VideoSocialConfig) {
    this.config = config;
  }

  async publish(videoPath: string, opts: PublishOptions): Promise<PublishResult> {
    const creds = resolveTwitterCredentials(this.config);
    if (!creds) {
      return {
        platform: "twitter",
        success: false,
        error:
          "Twitter credentials not configured. Need apiKey, apiSecret, accessToken, accessSecret.\n" +
          "See: https://developer.twitter.com/en/portal/dashboard",
      };
    }

    try {
      const { TwitterApi } = await import("twitter-api-v2");

      const client = new TwitterApi({
        appKey: creds.apiKey,
        appSecret: creds.apiSecret,
        accessToken: creds.accessToken,
        accessSecret: creds.accessSecret,
      });

      // Upload via v1 chunked upload
      const mediaId = await client.v1.uploadMedia(videoPath, {
        mimeType: "video/mp4",
        target: "tweet",
      });

      const text = opts.title.slice(0, 270);
      const tweet = await client.v2.tweet({
        text,
        media: { media_ids: [mediaId] },
      });

      return {
        platform: "twitter",
        success: true,
        url: tweet.data.id ? `https://twitter.com/i/web/status/${tweet.data.id}` : undefined,
      };
    } catch (err) {
      return {
        platform: "twitter",
        success: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }
}
