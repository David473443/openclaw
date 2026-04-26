import type { Command } from "commander";
import { spinner } from "@clack/prompts";
import path from "node:path";
import type { VideoSocialConfig } from "../config.js";
import type { VideoLogger } from "../types.js";
import {
  ALL_PLATFORM_NAMES,
  createPublisher,
  resolvePublisherPlatforms,
} from "../publishers/index.js";

export function registerPostCmd(
  parent: Command,
  config: VideoSocialConfig,
  logger: VideoLogger,
): void {
  parent
    .command("post")
    .description("Post an existing video file to social media platforms")
    .requiredOption("--file <path>", "Path to the video file (MP4)")
    .requiredOption(
      "--platforms <list>",
      `Comma-separated list of platforms or "all". Available: ${ALL_PLATFORM_NAMES.join(", ")}`,
    )
    .option("--title <title>", "Video title", "My AI Video")
    .option("--description <desc>", "Video description", "")
    .option("--tags <tags>", "Comma-separated tags (e.g. ai,video,nature)", "")
    .action(
      async (opts: {
        file: string;
        platforms: string;
        title: string;
        description: string;
        tags: string;
      }) => {
        const videoPath = path.resolve(opts.file);
        const platforms = resolvePublisherPlatforms(opts.platforms);

        if (platforms.length === 0) {
          logger.error(`No valid platforms specified. Available: ${ALL_PLATFORM_NAMES.join(", ")}`);
          process.exit(1);
        }

        const tags = opts.tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean);

        const publishOpts = { title: opts.title, description: opts.description, tags };

        let failCount = 0;

        for (const platform of platforms) {
          const pub = createPublisher(platform, config);

          const spin = spinner();
          spin.start(`Posting to ${platform}...`);

          const result = await pub.publish(videoPath, publishOpts);

          if (result.success) {
            spin.stop(`${platform}: posted${result.url ? ` — ${result.url}` : ""}`);
          } else {
            spin.stop(`${platform}: failed`);
            logger.warn(`  ${platform} error: ${result.error ?? "unknown"}`);
            failCount++;
          }
        }

        if (failCount > 0) {
          logger.warn(`${failCount}/${platforms.length} platform(s) failed`);
        } else {
          logger.info(`Successfully posted to ${platforms.length} platform(s)`);
        }
      },
    );
}
