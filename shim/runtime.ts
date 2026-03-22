/**
 * Standalone PluginRuntime factory — creates a runtime that the original code
 * can use in place of the OpenClaw framework runtime.
 *
 * The key bridge: `dispatchReplyFromConfig` calls the user's `onMessage` handler
 * instead of routing to an AI agent.
 */
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

import type { PluginRuntime, OpenClawConfig } from "./plugin-sdk.js";

export type OnMessageHandler = (ctx: {
  Body: string;
  From: string;
  To: string;
  AccountId: string;
  MediaPath?: string;
  MediaType?: string;
  context_token?: string;
  [key: string]: unknown;
}) => Promise<void>;

export function createStandaloneRuntime(opts: {
  dataDir: string;
  onMessage?: OnMessageHandler;
}): PluginRuntime {
  return {
    channel: {
      media: {
        saveMediaBuffer: async (
          buffer: Buffer,
          contentType?: string,
          subdir?: string,
          _maxBytes?: number,
          originalFilename?: string,
        ): Promise<{ path: string }> => {
          const dir = path.join(opts.dataDir, "media", subdir ?? "");
          await fs.mkdir(dir, { recursive: true });
          const ext = contentType
            ? mimeToExt(contentType)
            : ".bin";
          const name =
            originalFilename ||
            `${Date.now()}-${crypto.randomBytes(4).toString("hex")}${ext}`;
          const filePath = path.join(dir, name);
          await fs.writeFile(filePath, buffer);
          return { path: filePath };
        },
      },
      routing: {
        resolveAgentRoute: (
          _params: {
            cfg: OpenClawConfig;
            channel: string;
            accountId: string;
            peer: { kind: string; id: string };
          },
        ) => ({
          agentId: "default",
          sessionKey: "default",
          mainSessionKey: "default",
        }),
      },
      session: {
        resolveStorePath: () => path.join(opts.dataDir, "sessions"),
        recordInboundSession: async () => {},
      },
      reply: {
        finalizeInboundContext: (ctx: any) => ctx,
        resolveHumanDelayConfig: () => null,
        createReplyDispatcherWithTyping: (params: any) => ({
          dispatcher: { deliver: params.deliver, onError: params.onError },
          replyOptions: {},
          markDispatchIdle: () => {},
        }),
        withReplyDispatcher: async (params: {
          dispatcher: any;
          run: () => Promise<void>;
        }) => {
          await params.run();
        },
        dispatchReplyFromConfig: async (params: {
          ctx: any;
          cfg: unknown;
          dispatcher: unknown;
          replyOptions: unknown;
        }) => {
          if (opts.onMessage) {
            await opts.onMessage(
              params.ctx as Parameters<OnMessageHandler>[0],
            );
          }
        },
      },
      commands: {},
    },
  };
}

const MIME_EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/gif": ".gif",
  "image/webp": ".webp",
  "video/mp4": ".mp4",
  "audio/wav": ".wav",
  "audio/silk": ".silk",
  "audio/mpeg": ".mp3",
  "application/pdf": ".pdf",
};

function mimeToExt(mime: string): string {
  const ct = mime.split(";")[0].trim().toLowerCase();
  return MIME_EXT[ct] ?? ".bin";
}
