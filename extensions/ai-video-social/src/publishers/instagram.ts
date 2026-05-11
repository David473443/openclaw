import type { VideoSocialConfig } from "../config.js";
import type { PublishOptions, PublishResult, VideoPublisher } from "../types.js";
import { resolveInstagramCredentials } from "../config.js";

const GRAPH_API = "https://graph.facebook.com/v19.0";
const CONTAINER_POLL_INTERVAL_MS = 5_000;
const MAX_CONTAINER_POLLS = 24;

type ContainerStatusResponse = {
  status_code: string;
};

export class InstagramPublisher implements VideoPublisher {
  readonly platform = "instagram" as const;
  private readonly config: VideoSocialConfig;

  constructor(config: VideoSocialConfig) {
    this.config = config;
  }

  // Instagram Reels API requires a publicly accessible video URL.
  // Use publishFromUrl() when you have a hosted URL; publish() returns an instructive error.
  async publish(_videoPath: string, _opts: PublishOptions): Promise<PublishResult> {
    const creds = resolveInstagramCredentials(this.config);
    if (!creds) {
      return {
        platform: "instagram",
        success: false,
        error:
          "Instagram credentials not configured. Need accessToken and igUserId.\n" +
          "See: https://developers.facebook.com/docs/instagram-api/getting-started",
      };
    }

    return {
      platform: "instagram",
      success: false,
      error:
        "Instagram Reels API requires a publicly accessible video URL (Graph API limitation). " +
        "Upload your video to a CDN or S3 bucket first, then use the --video-url flag with publishFromUrl().",
    };
  }

  async publishFromUrl(videoUrl: string, opts: PublishOptions): Promise<PublishResult> {
    const creds = resolveInstagramCredentials(this.config);
    if (!creds) {
      return {
        platform: "instagram",
        success: false,
        error: "Instagram credentials not configured",
      };
    }

    try {
      const { igUserId, accessToken } = creds;

      // Step 1: Create media container
      const containerUrl = new URL(`${GRAPH_API}/${igUserId}/media`);
      containerUrl.searchParams.set("media_type", "REELS");
      containerUrl.searchParams.set("video_url", videoUrl);
      containerUrl.searchParams.set("caption", opts.description);
      containerUrl.searchParams.set("access_token", accessToken);

      const containerResp = await fetch(containerUrl.toString(), { method: "POST" });
      if (!containerResp.ok) {
        throw new Error(`Instagram container create failed: HTTP ${containerResp.status}`);
      }

      const { id: containerId } = (await containerResp.json()) as { id: string };

      // Step 2: Poll until container is ready
      for (let i = 0; i < MAX_CONTAINER_POLLS; i++) {
        await sleep(CONTAINER_POLL_INTERVAL_MS);

        const statusUrl = new URL(`${GRAPH_API}/${containerId}`);
        statusUrl.searchParams.set("fields", "status_code");
        statusUrl.searchParams.set("access_token", accessToken);

        const statusResp = await fetch(statusUrl.toString());
        if (!statusResp.ok) continue;

        const status = (await statusResp.json()) as ContainerStatusResponse;

        if (status.status_code === "FINISHED") {
          // Step 3: Publish
          const publishUrl = new URL(`${GRAPH_API}/${igUserId}/media_publish`);
          publishUrl.searchParams.set("creation_id", containerId);
          publishUrl.searchParams.set("access_token", accessToken);

          const publishResp = await fetch(publishUrl.toString(), { method: "POST" });
          if (!publishResp.ok) {
            throw new Error(`Instagram publish failed: HTTP ${publishResp.status}`);
          }

          return { platform: "instagram", success: true };
        }

        if (status.status_code === "ERROR") {
          throw new Error("Instagram container processing failed");
        }
      }

      throw new Error("Instagram container processing timed out");
    } catch (err) {
      return {
        platform: "instagram",
        success: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
