import type { Command } from "commander";
import { spinner } from "@clack/prompts";
import path from "node:path";
import type { VideoSocialConfig } from "../config.js";
import type { GeneratorName, VideoLogger } from "../types.js";
import {
  GENERATOR_NAMES,
  createGenerator,
  resolveDefaultGeneratorName,
} from "../generators/index.js";
import {
  ALL_PLATFORM_NAMES,
  createPublisher,
  resolvePublisherPlatforms,
} from "../publishers/index.js";

export function registerCreatePostCmd(
  parent: Command,
  config: VideoSocialConfig,
  logger: VideoLogger,
): void {
  parent
    .command("create-post")
    .description("Generate a video from a prompt and post it to social media in one step")
    .requiredOption("--prompt <text>", "Text prompt describing the video to generate")
    .requiredOption(
      "--platforms <list>",
      `Comma-separated platforms or "all". Available: ${ALL_PLATFORM_NAMES.join(", ")}`,
    )
    .option("--generator <name>", `Generator to use: ${GENERATOR_NAMES.join(", ")} (default: hf)`)
    .option("--title <title>", "Video title", "My AI Video")
    .option("--description <desc>", "Video description", "")
    .option("--tags <tags>", "Comma-separated tags", "")
    .option("--output <path>", "Save generated video to this path (optional)")
    .action(
      async (opts: {
        prompt: string;
        platforms: string;
        generator?: string;
        title: string;
        description: string;
        tags: string;
        output?: string;
      }) => {
        const generatorName = (opts.generator ??
          resolveDefaultGeneratorName(config)) as GeneratorName;

        if (!GENERATOR_NAMES.includes(generatorName)) {
          logger.error(
            `Unknown generator: "${generatorName}". Valid: ${GENERATOR_NAMES.join(", ")}`,
          );
          process.exit(1);
        }

        const outputPath = path.resolve(opts.output ?? `./video-${Date.now()}.mp4`);
        const platforms = resolvePublisherPlatforms(opts.platforms);

        if (platforms.length === 0) {
          logger.error(`No valid platforms specified. Available: ${ALL_PLATFORM_NAMES.join(", ")}`);
          process.exit(1);
        }

        const tags = opts.tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean);

        // Generate
        const gen = createGenerator(generatorName, config);
        const genSpin = spinner();
        genSpin.start(`Generating video with ${generatorName}...`);

        let videoPath: string;
        try {
          const result = await gen.generate({ prompt: opts.prompt, outputPath });
          videoPath = result.path;
          genSpin.stop(
            `Video generated: ${result.path} (${(result.sizeBytes / 1024 / 1024).toFixed(1)} MB)`,
          );
        } catch (err) {
          genSpin.stop("Generation failed");
          logger.error(err instanceof Error ? err.message : String(err));
          process.exit(1);
        }

        // Post to each platform
        const publishOpts = { title: opts.title, description: opts.description, tags };
        let failCount = 0;

        for (const platform of platforms) {
          const pub = createPublisher(platform, config);
          const pubSpin = spinner();
          pubSpin.start(`Posting to ${platform}...`);

          const result = await pub.publish(videoPath, publishOpts);

          if (result.success) {
            pubSpin.stop(`${platform}: posted${result.url ? ` — ${result.url}` : ""}`);
          } else {
            pubSpin.stop(`${platform}: failed`);
            logger.warn(`  ${platform} error: ${result.error ?? "unknown"}`);
            failCount++;
          }
        }

        if (failCount > 0) {
          logger.warn(`${failCount}/${platforms.length} platform(s) failed`);
        } else {
          logger.info(`Done! Posted to ${platforms.length} platform(s)`);
        }
      },
    );
}
