export type GeneratorName = "hf" | "higgsfield" | "luma";

export type PlatformName = "youtube" | "tiktok" | "twitter" | "instagram" | "facebook";

export const ALL_PLATFORM_NAMES: PlatformName[] = [
  "youtube",
  "tiktok",
  "twitter",
  "instagram",
  "facebook",
];

export type GenerateOptions = {
  prompt: string;
  model?: string;
  outputPath: string;
  durationSeconds?: number;
};

export type GeneratedVideo = {
  path: string;
  mimeType: "video/mp4";
  sizeBytes: number;
  generatorName: GeneratorName;
  durationSeconds?: number;
};

export type PublishOptions = {
  title: string;
  description: string;
  tags: string[];
};

export type PublishResult = {
  platform: PlatformName;
  success: boolean;
  url?: string;
  error?: string;
};

export interface VideoGenerator {
  generate(opts: GenerateOptions): Promise<GeneratedVideo>;
}

export interface VideoPublisher {
  readonly platform: PlatformName;
  publish(videoPath: string, opts: PublishOptions): Promise<PublishResult>;
}

export type VideoLogger = {
  info: (message: string) => void;
  warn: (message: string) => void;
  error: (message: string) => void;
};
