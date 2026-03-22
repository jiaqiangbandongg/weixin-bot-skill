/**
 * Shim for `openclaw/plugin-sdk` — provides all symbols that the original source
 * imports from the OpenClaw plugin SDK. Each export is a standalone replacement
 * so the original code can run outside the OpenClaw platform.
 *
 * @module shim/plugin-sdk
 */

// ─── Types ───────────────────────────────────────────────────────────────────

/** Minimal stand-in for OpenClaw's PluginRuntime. */
export type PluginRuntime = {
  channel: PluginChannelRuntime;
};

export type PluginChannelRuntime = {
  media: {
    saveMediaBuffer: (
      buffer: Buffer,
      contentType?: string,
      subdir?: string,
      maxBytes?: number,
      originalFilename?: string,
    ) => Promise<{ path: string }>;
  };
  routing: {
    resolveAgentRoute: (params: {
      cfg: OpenClawConfig;
      channel: string;
      accountId: string;
      peer: { kind: string; id: string };
    }) => { agentId?: string; sessionKey?: string; mainSessionKey?: string };
  };
  session: {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolveStorePath: (store: any, params: { agentId?: string }) => string;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    recordInboundSession: (params: any) => Promise<void>;
  };
  reply: {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    finalizeInboundContext: (ctx: any) => any;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolveHumanDelayConfig: (config: any, agentId?: string) => any;
    createReplyDispatcherWithTyping: (params: {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      humanDelay: any;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      typingCallbacks: any;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      deliver: (payload: any) => Promise<void>;
      onError: (err: unknown, info: { kind: string }) => void;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    }) => { dispatcher: any; replyOptions: any; markDispatchIdle: () => void };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    withReplyDispatcher: (params: { dispatcher: any; run: () => Promise<void> }) => Promise<void>;
    dispatchReplyFromConfig: (params: {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ctx: any;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      cfg: any;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      dispatcher: any;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      replyOptions: any;
    }) => Promise<void>;
  };
  commands: unknown;
};

/** Minimal OpenClaw plugin API stand-in. */
export type OpenClawPluginApi = {
  runtime: PluginRuntime;
  registerChannel: (opts: { plugin: unknown }) => void;
  registerCli: (fn: unknown, opts?: unknown) => void;
};

/** Minimal ChannelPlugin interface stand-in. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export type ChannelPlugin<T = unknown> = {
  id: string;
  meta?: unknown;
  configSchema?: unknown;
  capabilities?: unknown;
  messaging?: unknown;
  agentPrompt?: unknown;
  reload?: unknown;
  config: unknown;
  outbound: unknown;
  status: unknown;
  auth: unknown;
  gateway: unknown;
};

/** Stand-in for OpenClaw's config shape. */
export type OpenClawConfig = {
  channels?: Record<string, unknown>;
  session?: { store?: unknown };
  [key: string]: unknown;
};

/** Stand-in for gateway status snapshot. */
export type ChannelAccountSnapshot = Record<string, unknown>;

/** Stand-in for the reply payload type used by send.ts. */
export type ReplyPayload = {
  text?: string;
  mediaUrl?: string;
  mediaUrls?: string[];
};

// ─── Functions ───────────────────────────────────────────────────────────────

/**
 * Normalize a raw account ID to a filesystem-safe string.
 * Replaces `@` and `.` with `-`, lowercases.
 */
export function normalizeAccountId(raw: string): string {
  return raw.trim().replace(/[@.]/g, "-").toLowerCase();
}

/** No-op: schema pass-through (OpenClaw-specific wrapper not needed). */
export function buildChannelConfigSchema(schema: unknown): unknown {
  return schema;
}

/**
 * Strip common Markdown formatting from text (inline styles, headings, etc.).
 * Replaces `openclaw/plugin-sdk`'s version.
 */
export function stripMarkdown(text: string): string {
  let r = text;
  r = r.replace(/\*\*(.+?)\*\*/g, "$1");
  r = r.replace(/\*(.+?)\*/g, "$1");
  r = r.replace(/__(.+?)__/g, "$1");
  r = r.replace(/_(.+?)_/g, "$1");
  r = r.replace(/~~(.+?)~~/g, "$1");
  r = r.replace(/`([^`]+)`/g, "$1");
  r = r.replace(/^#{1,6}\s+/gm, "");
  r = r.replace(/^[>\s]*>/gm, "");
  r = r.replace(/^[\s]*[-*+]\s/gm, "• ");
  r = r.replace(/^[\s]*\d+\.\s/gm, "");
  r = r.replace(/^---+$/gm, "");
  return r;
}

/**
 * File-lock shim: standalone SDK runs single-process, so we just execute fn() directly.
 */
export async function withFileLock<T>(
  _filePath: string,
  _opts: unknown,
  fn: () => Promise<T>,
): Promise<T> {
  return fn();
}

/**
 * Create typing indicator callbacks with keepalive support.
 * Replaces `openclaw/plugin-sdk`'s version.
 */
export function createTypingCallbacks(opts: {
  start: () => Promise<void>;
  stop: () => Promise<void>;
  onStartError?: (err: unknown) => void;
  onStopError?: (err: unknown) => void;
  keepaliveIntervalMs?: number;
}): { start: () => void; stop: () => void } {
  let interval: ReturnType<typeof setInterval> | null = null;
  return {
    start: () => {
      opts.start().catch(opts.onStartError ?? (() => {}));
      if (opts.keepaliveIntervalMs) {
        if (interval) clearInterval(interval);
        interval = setInterval(() => {
          opts.start().catch(opts.onStartError ?? (() => {}));
        }, opts.keepaliveIntervalMs);
      }
    },
    stop: () => {
      if (interval) {
        clearInterval(interval);
        interval = null;
      }
      opts.stop().catch(opts.onStopError ?? (() => {}));
    },
  };
}

/**
 * Authorization shim: standalone SDK always allows all senders.
 * Users should implement access control via middleware.
 */
export async function resolveSenderCommandAuthorizationWithRuntime(_opts: unknown): Promise<{
  senderAllowedForCommands: boolean;
  commandAuthorized: boolean;
}> {
  return { senderAllowedForCommands: true, commandAuthorized: true };
}

/**
 * DM authorization shim: always allowed in standalone SDK.
 */
export function resolveDirectDmAuthorizationOutcome(_opts: unknown): string {
  return "allowed";
}

/**
 * Temp directory shim: returns a SDK-specific temp path.
 */
export function resolvePreferredOpenClawTmpDir(): string {
  return process.env.WEIXIN_BOT_TMP_DIR || "/tmp/weixin-bot";
}
