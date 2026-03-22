/**
 * weixin-bot-sdk — 通用微信 Bot SDK
 *
 * 从 @tencent-weixin/openclaw-weixin v1.0.2 最小改动提取。
 * 事件驱动，框架无关，零 OpenClaw 依赖。
 */
import { EventEmitter } from "node:events";
import path from "node:path";

import { createStandaloneRuntime } from "./shim/runtime.js";
import type { OnMessageHandler } from "./shim/runtime.js";
import { normalizeAccountId } from "./shim/plugin-sdk.js";
import type { OpenClawConfig, ChannelAccountSnapshot } from "./shim/plugin-sdk.js";

import {
  registerWeixinAccountId,
  saveWeixinAccount,
  loadWeixinAccount,
  listIndexedWeixinAccountIds,
  resolveWeixinAccount,
  DEFAULT_BASE_URL,
  CDN_BASE_URL,
} from "./src/auth/accounts.js";
import type { ResolvedWeixinAccount } from "./src/auth/accounts.js";
import {
  DEFAULT_ILINK_BOT_TYPE,
  startWeixinLoginWithQr,
  waitForWeixinLogin,
} from "./src/auth/login-qr.js";
import { setWeixinRuntime } from "./src/runtime.js";
import { monitorWeixinProvider } from "./src/monitor/monitor.js";
import { sendMessageWeixin, markdownToPlainText } from "./src/messaging/send.js";
import { sendWeixinMediaFile } from "./src/messaging/send-media.js";
import { downloadRemoteImageToTemp } from "./src/cdn/upload.js";
import { getContextToken, setContextToken } from "./src/messaging/inbound.js";
import { assertSessionActive } from "./src/api/session-guard.js";
import { sendTyping as sendTypingApi } from "./src/api/api.js";
import { TypingStatus } from "./src/api/types.js";
import type { WeixinMessage, MessageItem } from "./src/api/types.js";
import { MessageItemType } from "./src/api/types.js";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface BotConfig {
  /** Saved bot token (skip QR login if provided). */
  token?: string;
  /** Saved account ID. */
  accountId?: string;
  /** API base URL. */
  baseUrl?: string;
  /** CDN base URL. */
  cdnBaseUrl?: string;
  /** Data storage directory. */
  dataDir?: string;
  /** Log level: TRACE | DEBUG | INFO | WARN | ERROR. */
  logLevel?: string;
  /** Long-poll timeout (ms). */
  longPollTimeoutMs?: number;
  /** bot_type parameter for QR login. */
  botType?: string;
}

export interface InboundMessage {
  /** Unique message ID. */
  id: string;
  /** Sender userId. */
  from: string;
  /** Message type. */
  type: "text" | "image" | "voice" | "video" | "file";
  /** Message text (or voice-to-text). */
  text: string;
  /** Timestamp (ms). */
  timestamp: number;
  /** Local media path (after CDN download + decrypt). */
  mediaPath?: string;
  /** Media MIME type. */
  mediaType?: string;
  /** Internal context token for replies. */
  contextToken?: string;
  /** Account ID. */
  accountId: string;
  /** Raw protocol message. */
  raw: WeixinMessage;
  /** Convenience: reply with text. */
  reply: (text: string) => Promise<{ messageId: string }>;
  /** Convenience: reply with image. */
  replyImage: (filePath: string, caption?: string) => Promise<{ messageId: string }>;
}

export interface BotEvents {
  qrcode: [data: { url: string }];
  "qrcode.scanned": [];
  login: [account: { accountId: string; baseUrl: string }];
  ready: [];
  stop: [];
  "session.expired": [accountId: string];
  message: [msg: InboundMessage];
  "message.text": [msg: InboundMessage];
  "message.image": [msg: InboundMessage];
  "message.voice": [msg: InboundMessage];
  "message.video": [msg: InboundMessage];
  "message.file": [msg: InboundMessage];
  error: [err: Error];
}

// ─── WeChatBot ───────────────────────────────────────────────────────────────

export class WeChatBot extends EventEmitter<BotEvents> {
  private config: Required<
    Pick<BotConfig, "baseUrl" | "cdnBaseUrl" | "dataDir" | "logLevel" | "longPollTimeoutMs" | "botType">
  > &
    Pick<BotConfig, "token" | "accountId">;

  private abortController: AbortController | null = null;
  private account: ResolvedWeixinAccount | null = null;
  private _running = false;

  constructor(config?: BotConfig) {
    super();
    this.config = {
      token: config?.token,
      accountId: config?.accountId,
      baseUrl: config?.baseUrl ?? DEFAULT_BASE_URL,
      cdnBaseUrl: config?.cdnBaseUrl ?? CDN_BASE_URL,
      dataDir: config?.dataDir ?? ".webot-data",
      logLevel: config?.logLevel ?? "INFO",
      longPollTimeoutMs: config?.longPollTimeoutMs ?? 35_000,
      botType: config?.botType ?? DEFAULT_ILINK_BOT_TYPE,
    };

    // Set log level
    if (config?.logLevel) {
      process.env.OPENCLAW_LOG_LEVEL = config.logLevel;
    }
  }

  get running(): boolean {
    return this._running;
  }

  /**
   * Start the bot: QR login (if needed) → long-poll loop.
   */
  async start(): Promise<void> {
    const dataDir = path.resolve(this.config.dataDir);

    // Try to load saved account
    let token = this.config.token;
    let accountId = this.config.accountId;

    if (!token && accountId) {
      const saved = loadWeixinAccount(accountId);
      if (saved?.token) {
        token = saved.token;
      }
    }

    // Try first registered account if none specified
    if (!token && !accountId) {
      const ids = listIndexedWeixinAccountIds();
      if (ids.length > 0) {
        accountId = ids[0];
        const saved = loadWeixinAccount(accountId);
        if (saved?.token) {
          token = saved.token;
        }
      }
    }

    // QR login if no token
    if (!token) {
      const loginResult = await this.doQrLogin();
      if (!loginResult) {
        throw new Error("QR login failed");
      }
      token = loginResult.token;
      accountId = loginResult.accountId;
    }

    if (!accountId) {
      throw new Error("accountId is required");
    }

    // Build shimmed OpenClaw config
    const cfg: OpenClawConfig = {
      channels: {
        "openclaw-weixin": {
          baseUrl: this.config.baseUrl,
          cdnBaseUrl: this.config.cdnBaseUrl,
        },
      },
    };

    // Resolve account
    this.account = {
      accountId,
      baseUrl: this.config.baseUrl,
      cdnBaseUrl: this.config.cdnBaseUrl,
      token,
      enabled: true,
      configured: true,
    };

    // Create standalone runtime with message handler
    const onMessage: OnMessageHandler = async (ctx) => {
      this.handleInboundContext(ctx, this.account!);
    };

    const runtime = createStandaloneRuntime({
      dataDir,
      onMessage,
    });

    setWeixinRuntime(runtime);

    // Start monitor loop
    this.abortController = new AbortController();
    this._running = true;
    this.emit("ready");

    try {
      await monitorWeixinProvider({
        baseUrl: this.config.baseUrl,
        cdnBaseUrl: this.config.cdnBaseUrl,
        token,
        accountId,
        config: cfg,
        abortSignal: this.abortController.signal,
        longPollTimeoutMs: this.config.longPollTimeoutMs,
        setStatus: (status: ChannelAccountSnapshot) => {
          // Could emit status events here
        },
      });
    } catch (err) {
      if (this.abortController.signal.aborted) {
        // Normal stop
      } else {
        this.emit("error", err instanceof Error ? err : new Error(String(err)));
      }
    } finally {
      this._running = false;
      this.emit("stop");
    }
  }

  /**
   * Stop the bot gracefully.
   */
  async stop(): Promise<void> {
    this.abortController?.abort();
  }

  // ─── Message sending ────────────────────────────────────────────────────

  async sendText(to: string, text: string): Promise<{ messageId: string }> {
    this.ensureAccount();
    assertSessionActive(this.account!.accountId);
    const contextToken = getContextToken(this.account!.accountId, to);
    if (!contextToken) {
      throw new Error(`No context token for user ${to}. Wait for an inbound message first.`);
    }
    return sendMessageWeixin({
      to,
      text,
      opts: {
        baseUrl: this.account!.baseUrl,
        token: this.account!.token,
        contextToken,
      },
    });
  }

  async sendImage(to: string, filePath: string, caption?: string): Promise<{ messageId: string }> {
    return this.sendMedia(to, filePath, caption);
  }

  async sendVideo(to: string, filePath: string, caption?: string): Promise<{ messageId: string }> {
    return this.sendMedia(to, filePath, caption);
  }

  async sendFile(to: string, filePath: string, caption?: string): Promise<{ messageId: string }> {
    return this.sendMedia(to, filePath, caption);
  }

  async sendTyping(to: string): Promise<void> {
    this.ensureAccount();
    // Note: typing requires a typing_ticket from getConfig; best-effort
    try {
      await sendTypingApi({
        baseUrl: this.account!.baseUrl,
        token: this.account!.token,
        body: { ilink_user_id: to, status: TypingStatus.TYPING },
      });
    } catch {
      // Best-effort
    }
  }

  async cancelTyping(to: string): Promise<void> {
    this.ensureAccount();
    try {
      await sendTypingApi({
        baseUrl: this.account!.baseUrl,
        token: this.account!.token,
        body: { ilink_user_id: to, status: TypingStatus.CANCEL },
      });
    } catch {
      // Best-effort
    }
  }

  // ─── Internal ───────────────────────────────────────────────────────────

  private async sendMedia(
    to: string,
    mediaPath: string,
    caption?: string,
  ): Promise<{ messageId: string }> {
    this.ensureAccount();
    assertSessionActive(this.account!.accountId);
    const contextToken = getContextToken(this.account!.accountId, to);
    if (!contextToken) {
      throw new Error(`No context token for user ${to}.`);
    }

    let filePath: string;
    if (mediaPath.startsWith("http://") || mediaPath.startsWith("https://")) {
      filePath = await downloadRemoteImageToTemp(
        mediaPath,
        "/tmp/weixin-bot/media/outbound-temp",
      );
    } else if (mediaPath.startsWith("file://")) {
      filePath = new URL(mediaPath).pathname;
    } else if (!path.isAbsolute(mediaPath)) {
      filePath = path.resolve(mediaPath);
    } else {
      filePath = mediaPath;
    }

    return sendWeixinMediaFile({
      filePath,
      to,
      text: caption ?? "",
      opts: {
        baseUrl: this.account!.baseUrl,
        token: this.account!.token,
        contextToken,
      },
      cdnBaseUrl: this.account!.cdnBaseUrl,
    });
  }

  private ensureAccount(): void {
    if (!this.account) {
      throw new Error("Bot not started. Call bot.start() first.");
    }
  }

  private async doQrLogin(): Promise<{ token: string; accountId: string } | null> {
    const startResult = await startWeixinLoginWithQr({
      apiBaseUrl: this.config.baseUrl,
      botType: this.config.botType,
    });

    if (!startResult.qrcodeUrl) {
      this.emit("error", new Error(startResult.message));
      return null;
    }

    this.emit("qrcode", { url: startResult.qrcodeUrl });

    // Print QR code to terminal
    try {
      const qrcodeterminal = await import("qrcode-terminal");
      qrcodeterminal.default.generate(startResult.qrcodeUrl, { small: true }, (qr: string) => {
        console.log(qr);
      });
    } catch {
      console.log(`QR Code URL: ${startResult.qrcodeUrl}`);
    }

    const waitResult = await waitForWeixinLogin({
      sessionKey: startResult.sessionKey,
      apiBaseUrl: this.config.baseUrl,
      timeoutMs: 480_000,
      botType: this.config.botType,
    });

    if (waitResult.connected && waitResult.botToken && waitResult.accountId) {
      const normalizedId = normalizeAccountId(waitResult.accountId);
      saveWeixinAccount(normalizedId, {
        token: waitResult.botToken,
        baseUrl: waitResult.baseUrl,
        userId: waitResult.userId,
      });
      registerWeixinAccountId(normalizedId);

      this.emit("login", {
        accountId: normalizedId,
        baseUrl: waitResult.baseUrl ?? this.config.baseUrl,
      });

      return {
        token: waitResult.botToken,
        accountId: normalizedId,
      };
    }

    this.emit("error", new Error(waitResult.message));
    return null;
  }

  private handleInboundContext(
    ctx: Record<string, unknown>,
    account: ResolvedWeixinAccount,
  ): void {
    const from = (ctx.From ?? ctx.To ?? "") as string;
    const body = (ctx.Body ?? "") as string;
    const mediaPath = ctx.MediaPath as string | undefined;
    const mediaType = ctx.MediaType as string | undefined;
    const contextToken = ctx.context_token as string | undefined;

    // Determine type from media
    let type: InboundMessage["type"] = "text";
    if (mediaType?.startsWith("image/")) type = "image";
    else if (mediaType?.startsWith("video/")) type = "video";
    else if (mediaType?.startsWith("audio/")) type = "voice";
    else if (mediaPath && mediaType) type = "file";

    const msg: InboundMessage = {
      id: (ctx.MessageSid ?? "") as string,
      from,
      type,
      text: body,
      timestamp: (ctx.Timestamp ?? Date.now()) as number,
      mediaPath,
      mediaType,
      contextToken,
      accountId: account.accountId,
      raw: {} as WeixinMessage,
      reply: async (text: string) => {
        if (!contextToken) throw new Error("No context token for reply");
        return sendMessageWeixin({
          to: from,
          text,
          opts: {
            baseUrl: account.baseUrl,
            token: account.token,
            contextToken,
          },
        });
      },
      replyImage: async (filePath: string, caption?: string) => {
        if (!contextToken) throw new Error("No context token for reply");
        let resolvedPath: string;
        if (filePath.startsWith("http://") || filePath.startsWith("https://")) {
          resolvedPath = await downloadRemoteImageToTemp(
            filePath,
            "/tmp/weixin-bot/media/outbound-temp",
          );
        } else {
          resolvedPath = path.isAbsolute(filePath) ? filePath : path.resolve(filePath);
        }
        return sendWeixinMediaFile({
          filePath: resolvedPath,
          to: from,
          text: caption ?? "",
          opts: {
            baseUrl: account.baseUrl,
            token: account.token,
            contextToken,
          },
          cdnBaseUrl: account.cdnBaseUrl,
        });
      },
    };

    // Store context token so sendText/sendImage can use it
    if (contextToken) {
      setContextToken(account.accountId, from, contextToken);
    }

    this.emit("message", msg);
    this.emit(`message.${type}`, msg);
  }
}

// ─── Re-exports ──────────────────────────────────────────────────────────────

export type {
  WeixinMessage,
  MessageItem,
  SendMessageReq,
  GetUpdatesResp,
} from "./src/api/types.js";

export {
  MessageItemType,
  MessageType,
  MessageState,
  UploadMediaType,
  TypingStatus,
} from "./src/api/types.js";

export type { WeixinApiOptions } from "./src/api/api.js";
