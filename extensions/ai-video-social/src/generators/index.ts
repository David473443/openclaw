import type { VideoSocialConfig } from "../config.js";
import type { GeneratorName, VideoGenerator } from "../types.js";
import { HiggsFieldGenerator } from "./higgsfield.js";
import { HuggingFaceGenerator } from "./huggingface.js";
import { LumaGenerator } from "./luma.js";

export function createGenerator(name: GeneratorName, config: VideoSocialConfig): VideoGenerator {
  switch (name) {
    case "hf":
      return new HuggingFaceGenerator(config);
    case "higgsfield":
      return new HiggsFieldGenerator(config);
    case "luma":
      return new LumaGenerator(config);
  }
}

export function resolveDefaultGeneratorName(config: VideoSocialConfig): GeneratorName {
  return config.defaultGenerator ?? "hf";
}

export const GENERATOR_NAMES: GeneratorName[] = ["hf", "higgsfield", "luma"];
