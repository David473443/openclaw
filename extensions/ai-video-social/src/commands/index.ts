import type { Command } from "commander";
import type { VideoSocialConfig } from "../config.js";
import type { VideoLogger } from "../types.js";
import { registerConfigCmd } from "./config-cmd.js";
import { registerCreatePostCmd } from "./create-post.js";
import { registerGenerateCmd } from "./generate.js";
import { registerPostCmd } from "./post.js";

export function registerVideoCli(params: {
  program: Command;
  config: VideoSocialConfig;
  logger: VideoLogger;
}): void {
  const { program, config, logger } = params;

  const root = program
    .command("video")
    .description("Free AI video generation and social media auto-posting");

  registerGenerateCmd(root, config, logger);
  registerPostCmd(root, config, logger);
  registerCreatePostCmd(root, config, logger);
  registerConfigCmd(root, config, logger);
}
