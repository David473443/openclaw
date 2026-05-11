import type { Command } from "commander";
import type { VideoSocialConfig } from "../config.js";
import type { VideoLogger } from "../types.js";

export function registerConfigCmd(
  parent: Command,
  config: VideoSocialConfig,
  logger: VideoLogger,
): void {
  const cmd = parent
    .command("config")
    .description("Show AI Video Social configuration and credential status");

  cmd
    .command("show")
    .description("Show which generators and platforms are configured")
    .action(() => {
      const ok = (v: boolean) => (v ? "[OK]" : "[--]");

      const hfOk = Boolean(
        config.huggingface?.token ?? process.env.HF_API_KEY ?? process.env.HUGGINGFACE_API_KEY,
      );
      const hfOk2 = Boolean(config.higgsfield?.apiKey ?? process.env.HIGGSFIELD_API_KEY);
      const lumaOk = Boolean(config.luma?.apiKey ?? process.env.LUMA_API_KEY);

      const ytOk = Boolean(
        (config.youtube?.clientId ?? process.env.YOUTUBE_CLIENT_ID) &&
        (config.youtube?.clientSecret ?? process.env.YOUTUBE_CLIENT_SECRET) &&
        (config.youtube?.refreshToken ?? process.env.YOUTUBE_REFRESH_TOKEN),
      );
      const ttOk = Boolean(config.tiktok?.accessToken ?? process.env.TIKTOK_ACCESS_TOKEN);
      const twOk = Boolean(
        (config.twitter?.apiKey ?? process.env.TWITTER_API_KEY) &&
        (config.twitter?.apiSecret ?? process.env.TWITTER_API_SECRET) &&
        (config.twitter?.accessToken ?? process.env.TWITTER_ACCESS_TOKEN) &&
        (config.twitter?.accessSecret ?? process.env.TWITTER_ACCESS_SECRET),
      );
      const igOk = Boolean(
        (config.instagram?.accessToken ?? process.env.INSTAGRAM_ACCESS_TOKEN) &&
        (config.instagram?.igUserId ?? process.env.INSTAGRAM_IG_USER_ID),
      );
      const fbOk = Boolean(
        (config.facebook?.pageAccessToken ?? process.env.FACEBOOK_PAGE_ACCESS_TOKEN) &&
        (config.facebook?.pageId ?? process.env.FACEBOOK_PAGE_ID),
      );

      logger.info("=== Generators ===");
      logger.info(`  ${ok(hfOk)}  HuggingFace (hf)   — free with HF account`);
      logger.info(`  ${ok(hfOk2)}  HiggsField         — high quality`);
      logger.info(`  ${ok(lumaOk)}  Luma AI (luma)     — 30 free/month`);

      logger.info("");
      logger.info("=== Platforms ===");
      logger.info(`  ${ok(ytOk)}  YouTube            — free (~6 uploads/day)`);
      logger.info(`  ${ok(ttOk)}  TikTok             — free (requires dev app review)`);
      logger.info(`  ${ok(twOk)}  Twitter/X          — free (85 uploads/day)`);
      logger.info(`  ${ok(igOk)}  Instagram          — free (requires public video URL)`);
      logger.info(`  ${ok(fbOk)}  Facebook           — free`);

      logger.info("");
      logger.info("=== Quick setup ===");
      logger.info("  # HuggingFace (get free token at huggingface.co/settings/tokens):");
      logger.info("  openclaw config set plugins.ai-video-social.huggingface.token hf_xxx");
      logger.info("");
      logger.info("  # HiggsField:");
      logger.info("  openclaw config set plugins.ai-video-social.higgsfield.apiKey <key>");
      logger.info("");
      logger.info("  # Luma AI (lumalabs.ai):");
      logger.info("  openclaw config set plugins.ai-video-social.luma.apiKey <key>");
      logger.info("");
      logger.info("  # YouTube (get OAuth2 refresh token via Google OAuth Playground):");
      logger.info("  openclaw config set plugins.ai-video-social.youtube.clientId <id>");
      logger.info("  openclaw config set plugins.ai-video-social.youtube.clientSecret <secret>");
      logger.info("  openclaw config set plugins.ai-video-social.youtube.refreshToken <token>");
      logger.info("");
      logger.info("  # TikTok (developer.tiktok.com):");
      logger.info("  openclaw config set plugins.ai-video-social.tiktok.accessToken <token>");
      logger.info("");
      logger.info("  # Twitter/X (developer.twitter.com):");
      logger.info("  openclaw config set plugins.ai-video-social.twitter.apiKey <key>");
      logger.info("  openclaw config set plugins.ai-video-social.twitter.apiSecret <secret>");
      logger.info("  openclaw config set plugins.ai-video-social.twitter.accessToken <token>");
      logger.info("  openclaw config set plugins.ai-video-social.twitter.accessSecret <secret>");
    });
}
