import type { VideoSocialConfig } from "../config.js";
import { ALL_PLATFORM_NAMES, type PlatformName, type VideoPublisher } from "../types.js";
import { FacebookPublisher } from "./facebook.js";
import { InstagramPublisher } from "./instagram.js";
import { TikTokPublisher } from "./tiktok.js";
import { TwitterPublisher } from "./twitter.js";
import { YouTubePublisher } from "./youtube.js";

export { ALL_PLATFORM_NAMES };

export function createPublisher(platform: PlatformName, config: VideoSocialConfig): VideoPublisher {
  switch (platform) {
    case "youtube":
      return new YouTubePublisher(config);
    case "tiktok":
      return new TikTokPublisher(config);
    case "twitter":
      return new TwitterPublisher(config);
    case "instagram":
      return new InstagramPublisher(config);
    case "facebook":
      return new FacebookPublisher(config);
  }
}

export function resolvePublisherPlatforms(raw: string): PlatformName[] {
  if (raw.trim().toLowerCase() === "all") {
    return [...ALL_PLATFORM_NAMES];
  }
  return raw
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter((s): s is PlatformName => ALL_PLATFORM_NAMES.includes(s as PlatformName));
}
