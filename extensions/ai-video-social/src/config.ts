import { z } from "zod";

const HuggingFaceConfigSchema = z
  .object({
    token: z.string().min(1).optional(),
    model: z.string().min(1).optional(),
  })
  .strict();

const HiggsFieldConfigSchema = z
  .object({
    apiKey: z.string().min(1).optional(),
  })
  .strict();

const LumaConfigSchema = z
  .object({
    apiKey: z.string().min(1).optional(),
  })
  .strict();

const YouTubeConfigSchema = z
  .object({
    clientId: z.string().min(1).optional(),
    clientSecret: z.string().min(1).optional(),
    refreshToken: z.string().min(1).optional(),
  })
  .strict();

const TikTokConfigSchema = z
  .object({
    accessToken: z.string().min(1).optional(),
  })
  .strict();

const TwitterConfigSchema = z
  .object({
    apiKey: z.string().min(1).optional(),
    apiSecret: z.string().min(1).optional(),
    accessToken: z.string().min(1).optional(),
    accessSecret: z.string().min(1).optional(),
  })
  .strict();

const InstagramConfigSchema = z
  .object({
    accessToken: z.string().min(1).optional(),
    igUserId: z.string().min(1).optional(),
  })
  .strict();

const FacebookConfigSchema = z
  .object({
    pageAccessToken: z.string().min(1).optional(),
    pageId: z.string().min(1).optional(),
  })
  .strict();

export const VideoSocialConfigSchema = z
  .object({
    defaultGenerator: z.enum(["hf", "higgsfield", "luma"]).optional(),
    huggingface: HuggingFaceConfigSchema.optional(),
    higgsfield: HiggsFieldConfigSchema.optional(),
    luma: LumaConfigSchema.optional(),
    youtube: YouTubeConfigSchema.optional(),
    tiktok: TikTokConfigSchema.optional(),
    twitter: TwitterConfigSchema.optional(),
    instagram: InstagramConfigSchema.optional(),
    facebook: FacebookConfigSchema.optional(),
  })
  .strict();

export type VideoSocialConfig = z.infer<typeof VideoSocialConfigSchema>;

export function parseVideoSocialConfig(value: unknown): VideoSocialConfig {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }
  const result = VideoSocialConfigSchema.safeParse(value);
  if (!result.success) {
    return {};
  }
  return result.data;
}

export function resolveHuggingFaceToken(config: VideoSocialConfig): string | undefined {
  return config.huggingface?.token ?? process.env.HF_API_KEY ?? process.env.HUGGINGFACE_API_KEY;
}

export function resolveHiggsFieldApiKey(config: VideoSocialConfig): string | undefined {
  return config.higgsfield?.apiKey ?? process.env.HIGGSFIELD_API_KEY;
}

export function resolveLumaApiKey(config: VideoSocialConfig): string | undefined {
  return config.luma?.apiKey ?? process.env.LUMA_API_KEY;
}

export function resolveYouTubeCredentials(
  config: VideoSocialConfig,
): { clientId: string; clientSecret: string; refreshToken: string } | undefined {
  const clientId = config.youtube?.clientId ?? process.env.YOUTUBE_CLIENT_ID;
  const clientSecret = config.youtube?.clientSecret ?? process.env.YOUTUBE_CLIENT_SECRET;
  const refreshToken = config.youtube?.refreshToken ?? process.env.YOUTUBE_REFRESH_TOKEN;
  if (!clientId || !clientSecret || !refreshToken) return undefined;
  return { clientId, clientSecret, refreshToken };
}

export function resolveTikTokToken(config: VideoSocialConfig): string | undefined {
  return config.tiktok?.accessToken ?? process.env.TIKTOK_ACCESS_TOKEN;
}

export function resolveTwitterCredentials(
  config: VideoSocialConfig,
): { apiKey: string; apiSecret: string; accessToken: string; accessSecret: string } | undefined {
  const apiKey = config.twitter?.apiKey ?? process.env.TWITTER_API_KEY;
  const apiSecret = config.twitter?.apiSecret ?? process.env.TWITTER_API_SECRET;
  const accessToken = config.twitter?.accessToken ?? process.env.TWITTER_ACCESS_TOKEN;
  const accessSecret = config.twitter?.accessSecret ?? process.env.TWITTER_ACCESS_SECRET;
  if (!apiKey || !apiSecret || !accessToken || !accessSecret) return undefined;
  return { apiKey, apiSecret, accessToken, accessSecret };
}

export function resolveInstagramCredentials(
  config: VideoSocialConfig,
): { accessToken: string; igUserId: string } | undefined {
  const accessToken = config.instagram?.accessToken ?? process.env.INSTAGRAM_ACCESS_TOKEN;
  const igUserId = config.instagram?.igUserId ?? process.env.INSTAGRAM_IG_USER_ID;
  if (!accessToken || !igUserId) return undefined;
  return { accessToken, igUserId };
}

export function resolveFacebookCredentials(
  config: VideoSocialConfig,
): { pageAccessToken: string; pageId: string } | undefined {
  const pageAccessToken =
    config.facebook?.pageAccessToken ?? process.env.FACEBOOK_PAGE_ACCESS_TOKEN;
  const pageId = config.facebook?.pageId ?? process.env.FACEBOOK_PAGE_ID;
  if (!pageAccessToken || !pageId) return undefined;
  return { pageAccessToken, pageId };
}
