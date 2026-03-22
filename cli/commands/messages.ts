import { WeChatBot } from "../../index.js";
import type { InboundMessage } from "../../index.js";
import { stderr, jsonOut, parseArgs, requireAccount } from "../helpers.js";
import { saveContextToken } from "../context-store.js";

function formatMessage(msg: InboundMessage): object {
  return {
    id: msg.id,
    from: msg.from,
    type: msg.type,
    text: msg.text,
    timestamp: msg.timestamp,
    mediaPath: msg.mediaPath || undefined,
    mediaType: msg.mediaType || undefined,
    contextToken: msg.contextToken || undefined,
    accountId: msg.accountId,
  };
}

export async function messagesCommand(argv: string[]): Promise<void> {
  const { flags } = parseArgs(argv);
  const watch = flags.watch === true;
  const limitStr = flags.limit;
  const limit = typeof limitStr === "string" ? parseInt(limitStr, 10) : undefined;

  const account = requireAccount(typeof flags.account === "string" ? flags.account : undefined);

  const bot = new WeChatBot({
    token: account.token,
    accountId: account.accountId,
    baseUrl: account.baseUrl,
    logLevel: "ERROR",
    // Use short poll timeout for one-shot mode
    longPollTimeoutMs: watch ? undefined : 5000,
  });

  if (watch) {
    await watchMessages(bot, account.accountId, limit);
  } else {
    await pollMessages(bot, account.accountId, limit);
  }
}

async function watchMessages(
  bot: WeChatBot,
  accountId: string,
  limit?: number,
): Promise<void> {
  stderr("Watching for messages... (Ctrl+C to stop)");

  let count = 0;

  bot.on("message", (msg) => {
    // Persist context token for later send commands
    if (msg.contextToken) {
      saveContextToken(accountId, msg.from, msg.contextToken);
    }
    jsonOut(formatMessage(msg));
    count++;

    if (limit && count >= limit) {
      stderr(`Reached limit of ${limit} messages.`);
      bot.stop().catch(() => {});
    }
  });

  bot.on("error", (err) => {
    stderr(`Error: ${err.message}`);
  });

  // Graceful shutdown
  const shutdown = () => {
    stderr("\nStopping...");
    bot.stop().catch(() => {});
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  try {
    await bot.start();
  } catch (err) {
    // Normal stop via abort
    if (bot.running) {
      jsonOut({ ok: false, error: String(err) });
      process.exit(3);
    }
  }
}

async function pollMessages(
  bot: WeChatBot,
  accountId: string,
  limit?: number,
): Promise<void> {
  stderr("Polling for messages...");

  const messages: object[] = [];
  const maxMessages = limit ?? 50;

  return new Promise<void>((resolve, reject) => {
    let done = false;

    bot.on("message", (msg) => {
      if (msg.contextToken) {
        saveContextToken(accountId, msg.from, msg.contextToken);
      }
      messages.push(formatMessage(msg));

      if (messages.length >= maxMessages) {
        finish();
      }
    });

    // After first poll cycle, output what we have
    bot.once("ready", () => {
      // Give the first poll cycle time to return messages
      setTimeout(() => {
        if (!done) finish();
      }, 6000);
    });

    bot.on("error", (err) => {
      if (!done) {
        done = true;
        jsonOut({ ok: false, error: err.message });
        bot.stop().catch(() => {});
        reject(err);
      }
    });

    function finish() {
      if (done) return;
      done = true;
      jsonOut(messages);
      bot.stop().catch(() => {});
      resolve();
    }

    bot.start().catch((err) => {
      if (!done) finish();
    });
  });
}
