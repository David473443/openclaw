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

export function registerGenerateCmd(
  parent: Command,
  config: VideoSocialConfig,
  logger: VideoLogger,
): void {
  parent
    .command("generate")
    .description("Generate a video from a text prompt using a free AI model")
    .requiredOption("--prompt <text>", "Text prompt describing the video to generate")
    .option("--generator <name>", `Generator to use: ${GENERATOR_NAMES.join(", ")} (default: hf)`)
    .option("--model <model>", "Model name override (HuggingFace only)")
    .option("--output <path>", "Output file path (default: ./video-<timestamp>.mp4)")
    .option("--duration <seconds>", "Video duration in seconds (generators that support it)", "5")
    .action(
      async (opts: {
        prompt: string;
        generator?: string;
        model?: string;
        output?: string;
        duration: string;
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
        const durationSeconds = Number.parseInt(opts.duration, 10);

        const gen = createGenerator(generatorName, config);

        const spin = spinner();
        spin.start(`Generating video with ${generatorName}...`);

        try {
          const result = await gen.generate({
            prompt: opts.prompt,
            model: opts.model,
            outputPath,
            durationSeconds,
          });
          spin.stop(
            `Video saved: ${result.path} (${(result.sizeBytes / 1024 / 1024).toFixed(1)} MB)`,
          );
        } catch (err) {
          spin.stop("Generation failed");
          logger.error(err instanceof Error ? err.message : String(err));
          process.exit(1);
        }
      },
    );
}
