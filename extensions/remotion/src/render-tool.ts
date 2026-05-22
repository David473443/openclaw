import { Type } from "@sinclair/typebox";
import os from "node:os";
import path from "node:path";
import type { OpenClawPluginApi } from "../../../src/plugins/types.js";

type PluginCfg = {
  serveUrl?: string;
  outputDir?: string;
  codec?: string;
  timeoutMs?: number;
  awsRegion?: string;
  functionName?: string;
  framesPerLambda?: number;
};

// Dynamic import helpers so the plugin loads even if remotion packages aren't installed.

async function loadRemotionRenderer() {
  try {
    return await import("@remotion/renderer");
  } catch {
    throw new Error(
      "Remotion renderer not installed. Run: npm install @remotion/renderer  (requires ffmpeg on PATH)",
    );
  }
}

async function loadRemotionLambda() {
  try {
    return await import("@remotion/lambda");
  } catch {
    throw new Error(
      "Remotion Lambda not installed. Run: npm install @remotion/lambda  (requires AWS credentials configured)",
    );
  }
}

export function createRemotionRenderTool(api: OpenClawPluginApi) {
  return {
    name: "remotion_render",
    description:
      "Render Remotion video compositions. Use action=list_compositions to discover available compositions in a bundle, or action=render to render one to a file (locally or via AWS Lambda).",
    parameters: Type.Object({
      action: Type.String({
        description: '"render" to produce a video, or "list_compositions" to inspect a bundle.',
      }),
      compositionId: Type.Optional(
        Type.String({ description: "Composition ID to render (required for action=render)." }),
      ),
      serveUrl: Type.Optional(
        Type.String({
          description:
            "URL of the bundled Remotion project. Overrides plugin config serveUrl.",
        }),
      ),
      mode: Type.Optional(
        Type.String({
          description: '"local" (default) renders on this machine; "lambda" uses AWS Lambda.',
        }),
      ),
      outputPath: Type.Optional(
        Type.String({
          description:
            "Output file path for local renders. Defaults to a temp file in the configured outputDir.",
        }),
      ),
      codec: Type.Optional(
        Type.String({
          description:
            "Video codec: h264 (default), vp8, vp9, hevc, mp3, wav, aac, gif. Overrides plugin config.",
        }),
      ),
      inputProps: Type.Optional(
        Type.Unknown({ description: "JSON props passed to the composition." }),
      ),
      awsRegion: Type.Optional(
        Type.String({ description: "AWS region for Lambda mode. Overrides plugin config." }),
      ),
      functionName: Type.Optional(
        Type.String({
          description: "Lambda function name for Lambda mode. Overrides plugin config.",
        }),
      ),
      durationInFrames: Type.Optional(
        Type.Number({ description: "Override composition duration in frames." }),
      ),
      fps: Type.Optional(Type.Number({ description: "Override composition frames per second." })),
      width: Type.Optional(Type.Number({ description: "Override composition width in pixels." })),
      height: Type.Optional(
        Type.Number({ description: "Override composition height in pixels." }),
      ),
    }),

    async execute(_id: string, params: Record<string, unknown>) {
      const pluginCfg = (api.pluginConfig ?? {}) as PluginCfg;

      const action = typeof params.action === "string" ? params.action.trim() : "render";

      const serveUrl =
        (typeof params.serveUrl === "string" && params.serveUrl.trim()) ||
        pluginCfg.serveUrl?.trim() ||
        "";

      if (!serveUrl) {
        throw new Error(
          'serveUrl is required. Set it in plugin config or pass it as a parameter. ' +
            'Build a bundle with: npx remotion bundle <entry-point>',
        );
      }

      const json = (payload: unknown) => ({
        content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
        details: payload,
      });

      if (action === "list_compositions") {
        const { getCompositions } = await loadRemotionRenderer();
        const comps = await getCompositions(serveUrl, {
          timeoutInMilliseconds: pluginCfg.timeoutMs ?? 30_000,
        });
        return json({
          serveUrl,
          compositions: comps.map((c) => ({
            id: c.id,
            width: c.width,
            height: c.height,
            fps: c.fps,
            durationInFrames: c.durationInFrames,
          })),
        });
      }

      if (action === "render") {
        const compositionId =
          typeof params.compositionId === "string" ? params.compositionId.trim() : "";
        if (!compositionId) {
          throw new Error('compositionId is required for action="render"');
        }

        const mode = params.mode === "lambda" ? "lambda" : "local";
        const codec =
          (typeof params.codec === "string" && params.codec.trim()) ||
          pluginCfg.codec ||
          "h264";
        const inputProps =
          params.inputProps && typeof params.inputProps === "object" && !Array.isArray(params.inputProps)
            ? (params.inputProps as Record<string, unknown>)
            : {};

        if (mode === "lambda") {
          const region =
            (typeof params.awsRegion === "string" && params.awsRegion.trim()) ||
            pluginCfg.awsRegion;
          const functionName =
            (typeof params.functionName === "string" && params.functionName.trim()) ||
            pluginCfg.functionName;

          if (!region || !functionName) {
            throw new Error(
              "awsRegion and functionName are required for Lambda rendering. " +
                "Set them in plugin config or pass as parameters.",
            );
          }

          const { renderMediaOnLambda, getRenderProgress } = await loadRemotionLambda();

          // oxlint-disable-next-line typescript/no-explicit-any
          const { renderId, bucketName } = await renderMediaOnLambda({
            region: region as Parameters<typeof renderMediaOnLambda>[0]["region"],
            functionName,
            composition: compositionId,
            serveUrl,
            codec: codec as Parameters<typeof renderMediaOnLambda>[0]["codec"],
            inputProps,
            framesPerLambda: pluginCfg.framesPerLambda,
          });

          const timeoutMs = pluginCfg.timeoutMs ?? 300_000;
          const deadline = Date.now() + timeoutMs;

          while (Date.now() < deadline) {
            const progress = await getRenderProgress({
              renderId,
              bucketName,
              functionName,
              region: region as Parameters<typeof getRenderProgress>[0]["region"],
            });

            if (progress.fatalErrorEncountered) {
              const errMsg =
                // oxlint-disable-next-line typescript/no-explicit-any
                (progress as any).errors?.[0]?.message ?? "unknown Lambda error";
              throw new Error(`Lambda render failed: ${errMsg} (renderId: ${renderId})`);
            }

            if (progress.done) {
              return json({
                success: true,
                mode: "lambda",
                compositionId,
                renderId,
                bucketName,
                // oxlint-disable-next-line typescript/no-explicit-any
                outputFile: (progress as any).outputFile,
                renderSize: progress.renderSize,
                timeToFinish: progress.timeToFinish,
              });
            }

            await new Promise<void>((r) => setTimeout(r, 2_000));
          }

          throw new Error(
            `Lambda render timed out after ${timeoutMs}ms (renderId: ${renderId}). ` +
              "Increase timeoutMs in plugin config or check Lambda logs.",
          );
        }

        // Local render
        const { renderMedia, selectComposition } = await loadRemotionRenderer();

        const outputDir = pluginCfg.outputDir ?? os.tmpdir();
        const outputPath =
          (typeof params.outputPath === "string" && params.outputPath.trim()) ||
          path.join(outputDir, `remotion-${compositionId}-${Date.now()}.mp4`);

        const compositionOverrides: Record<string, unknown> = {};
        if (typeof params.durationInFrames === "number")
          compositionOverrides.durationInFrames = params.durationInFrames;
        if (typeof params.fps === "number") compositionOverrides.fps = params.fps;
        if (typeof params.width === "number") compositionOverrides.width = params.width;
        if (typeof params.height === "number") compositionOverrides.height = params.height;

        const composition = await selectComposition({
          serveUrl,
          id: compositionId,
          inputProps,
          ...compositionOverrides,
          timeoutInMilliseconds: pluginCfg.timeoutMs ?? 30_000,
        });

        await renderMedia({
          composition,
          serveUrl,
          codec: codec as Parameters<typeof renderMedia>[0]["codec"],
          outputLocation: outputPath,
          inputProps,
          timeoutInMilliseconds: pluginCfg.timeoutMs ?? 120_000,
        });

        return json({
          success: true,
          mode: "local",
          compositionId,
          outputPath,
          codec,
        });
      }

      throw new Error(
        `Unknown action: "${action}". Supported: "render", "list_compositions".`,
      );
    },
  };
}
