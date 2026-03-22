import { setContextToken } from "../../src/messaging/inbound.js";
import { stderr, jsonOut, parseArgs, requireAccount, runWithBot } from "../helpers.js";
import { loadContextToken } from "../context-store.js";

function resolveContextToken(
  flags: Record<string, string | true>,
  accountId: string,
  to: string,
): string {
  const explicit = flags["context-token"];
  if (typeof explicit === "string" && explicit) return explicit;

  const stored = loadContextToken(accountId, to);
  if (stored) return stored;

  jsonOut({
    ok: false,
    error: `No context token for user "${to}". ` +
      `Either provide --context-token or run "weixin messages --watch" first to receive a message from this user.`,
  });
  process.exit(1);
}

export async function sendTextCommand(argv: string[]): Promise<void> {
  const { flags, positional } = parseArgs(argv);
  const text = positional[0];
  const to = flags.to;

  if (!text || typeof to !== "string") {
    jsonOut({ ok: false, error: 'Usage: weixin send "<text>" --to <userId>' });
    process.exit(1);
  }

  const account = requireAccount(typeof flags.account === "string" ? flags.account : undefined);
  const contextToken = resolveContextToken(flags, account.accountId, to);

  stderr(`Sending text to ${to}...`);

  // Inject context token into in-memory store so bot.sendText() finds it
  setContextToken(account.accountId, to, contextToken);

  await runWithBot(
    { token: account.token, accountId: account.accountId, baseUrl: account.baseUrl, logLevel: "ERROR" },
    async (bot) => {
      const result = await bot.sendText(to, text);
      jsonOut({ ok: true, messageId: result.messageId });
    },
  );
}

export async function sendImageCommand(argv: string[]): Promise<void> {
  await sendMediaCommand("image", argv);
}

export async function sendVideoCommand(argv: string[]): Promise<void> {
  await sendMediaCommand("video", argv);
}

export async function sendFileCommand(argv: string[]): Promise<void> {
  await sendMediaCommand("file", argv);
}

export async function sendVoiceCommand(argv: string[]): Promise<void> {
  await sendMediaCommand("voice", argv);
}

async function sendMediaCommand(type: string, argv: string[]): Promise<void> {
  const { flags, positional } = parseArgs(argv);
  const filePath = positional[0];
  const to = flags.to;
  const caption = typeof flags.caption === "string" ? flags.caption : undefined;

  if (!filePath || typeof to !== "string") {
    jsonOut({ ok: false, error: `Usage: weixin send-${type} <path> --to <userId>` });
    process.exit(1);
  }

  const account = requireAccount(typeof flags.account === "string" ? flags.account : undefined);
  const contextToken = resolveContextToken(flags, account.accountId, to);

  stderr(`Sending ${type} to ${to}...`);
  setContextToken(account.accountId, to, contextToken);

  await runWithBot(
    { token: account.token, accountId: account.accountId, baseUrl: account.baseUrl, logLevel: "ERROR" },
    async (bot) => {
      let result: { messageId: string };
      switch (type) {
        case "image":
          result = await bot.sendImage(to, filePath, caption);
          break;
        case "video":
          result = await bot.sendVideo(to, filePath, caption);
          break;
        default:
          result = await bot.sendFile(to, filePath, caption);
          break;
      }
      jsonOut({ ok: true, messageId: result.messageId });
    },
  );
}

export async function typingCommand(argv: string[]): Promise<void> {
  const { flags } = parseArgs(argv);
  const to = flags.to;
  const stop = flags.stop === true;

  if (typeof to !== "string") {
    jsonOut({ ok: false, error: "Usage: weixin typing --to <userId> [--stop]" });
    process.exit(1);
  }

  const account = requireAccount(typeof flags.account === "string" ? flags.account : undefined);
  stderr(stop ? `Cancelling typing to ${to}...` : `Sending typing to ${to}...`);

  await runWithBot(
    { token: account.token, accountId: account.accountId, baseUrl: account.baseUrl, logLevel: "ERROR" },
    async (bot) => {
      if (stop) {
        await bot.cancelTyping(to);
      } else {
        await bot.sendTyping(to);
      }
      jsonOut({ ok: true });
    },
  );
}
