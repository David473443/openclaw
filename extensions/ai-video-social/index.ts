import type { OpenClawPluginApi } from "openclaw/plugin-sdk";
import { registerVideoCli } from "./src/commands/index.js";
import { VideoSocialConfigSchema, parseVideoSocialConfig } from "./src/config.js";

const configSchema = {
  safeParse(value: unknown) {
    return VideoSocialConfigSchema.safeParse(value ?? {});
  },
  parse(value: unknown) {
    return parseVideoSocialConfig(value);
  },
  uiHints: {
    defaultGenerator: { label: "Default Generator", help: "hf, higgsfield, or luma" },
    "huggingface.token": { label: "HuggingFace Token", sensitive: true },
    "huggingface.model": { label: "HuggingFace Model Override" },
    "higgsfield.apiKey": { label: "HiggsField API Key", sensitive: true },
    "luma.apiKey": { label: "Luma AI API Key", sensitive: true },
    "youtube.clientId": { label: "YouTube Client ID" },
    "youtube.clientSecret": { label: "YouTube Client Secret", sensitive: true },
    "youtube.refreshToken": { label: "YouTube Refresh Token", sensitive: true },
    "tiktok.accessToken": { label: "TikTok Access Token", sensitive: true },
    "twitter.apiKey": { label: "Twitter API Key", sensitive: true },
    "twitter.apiSecret": { label: "Twitter API Secret", sensitive: true },
    "twitter.accessToken": { label: "Twitter Access Token", sensitive: true },
    "twitter.accessSecret": { label: "Twitter Access Secret", sensitive: true },
    "instagram.accessToken": { label: "Instagram Access Token", sensitive: true },
    "instagram.igUserId": { label: "Instagram User ID" },
    "facebook.pageAccessToken": { label: "Facebook Page Access Token", sensitive: true },
    "facebook.pageId": { label: "Facebook Page ID" },
  },
};

const videoSocialPlugin = {
  id: "ai-video-social",
  name: "AI Video Social",
  description:
    "Free AI video generation (HuggingFace, HiggsField, Luma AI) with auto-posting to YouTube, TikTok, Twitter/X, Instagram, and Facebook",
  configSchema,
  register(api: OpenClawPluginApi) {
    const config = parseVideoSocialConfig(api.pluginConfig ?? {});

    api.registerCli(
      ({ program }) =>
        registerVideoCli({
          program,
          config,
          logger: api.logger,
        }),
      { commands: ["video"] },
    );
  },
};

export default videoSocialPlugin;
