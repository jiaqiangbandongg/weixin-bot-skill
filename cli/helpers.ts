import {
  listIndexedWeixinAccountIds,
  loadWeixinAccount,
  DEFAULT_BASE_URL,
  CDN_BASE_URL,
} from "../src/auth/accounts.js";
import { WeChatBot } from "../index.js";
import type { BotConfig } from "../index.js";

// ─── Output helpers ──────────────────────────────────────────────────────────

export function stderr(msg: string): void {
  process.stderr.write(msg + "\n");
}

export function jsonOut(data: unknown): void {
  process.stdout.write(JSON.stringify(data) + "\n");
}

// ─── Arg parsing ─────────────────────────────────────────────────────────────

export type ParsedArgs = {
  flags: Record<string, string | true>;
  positional: string[];
};

export function parseArgs(argv: string[]): ParsedArgs {
  const flags: Record<string, string | true> = {};
  const positional: string[] = [];

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--") {
      positional.push(...argv.slice(i + 1));
      break;
    }
    if (arg.startsWith("--")) {
      const eqIdx = arg.indexOf("=");
      if (eqIdx !== -1) {
        flags[arg.slice(2, eqIdx)] = arg.slice(eqIdx + 1);
      } else {
        const next = argv[i + 1];
        if (next && !next.startsWith("--")) {
          flags[arg.slice(2)] = next;
          i++;
        } else {
          flags[arg.slice(2)] = true;
        }
      }
    } else {
      positional.push(arg);
    }
  }

  return { flags, positional };
}

// ─── Account helpers ─────────────────────────────────────────────────────────

export type ActiveAccount = {
  accountId: string;
  token: string;
  baseUrl: string;
  cdnBaseUrl: string;
  userId?: string;
};

export function getActiveAccount(preferredId?: string): ActiveAccount | null {
  const ids = listIndexedWeixinAccountIds();
  const tryIds = preferredId ? [preferredId, ...ids.filter((id) => id !== preferredId)] : ids;

  for (const id of tryIds) {
    const data = loadWeixinAccount(id);
    if (data?.token) {
      return {
        accountId: id,
        token: data.token,
        baseUrl: data.baseUrl || DEFAULT_BASE_URL,
        cdnBaseUrl: CDN_BASE_URL,
        userId: data.userId,
      };
    }
  }
  return null;
}

export function requireAccount(preferredId?: string): ActiveAccount {
  const acct = getActiveAccount(preferredId);
  if (!acct) {
    jsonOut({ ok: false, error: "Not logged in. Run: weixin login" });
    process.exit(2);
  }
  return acct;
}

// ─── Bot lifecycle helper ────────────────────────────────────────────────────

/**
 * Start a WeChatBot, wait for ready, run fn, then stop.
 * Handles the blocking nature of bot.start().
 */
export async function runWithBot(
  config: BotConfig,
  fn: (bot: WeChatBot) => Promise<void>,
): Promise<void> {
  const bot = new WeChatBot(config);

  return new Promise<void>((resolve, reject) => {
    let done = false;

    bot.once("ready", async () => {
      try {
        await fn(bot);
        done = true;
        await bot.stop();
        resolve();
      } catch (err) {
        done = true;
        await bot.stop().catch(() => {});
        reject(err);
      }
    });

    bot.once("error", (err) => {
      if (!done) {
        done = true;
        bot.stop().catch(() => {});
        reject(err);
      }
    });

    bot.start().catch((err) => {
      if (!done) {
        done = true;
        reject(err);
      }
    });
  });
}
