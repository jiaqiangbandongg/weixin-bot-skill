import { WeChatBot } from "../../index.js";
import { stderr, jsonOut, parseArgs } from "../helpers.js";

export async function loginCommand(argv: string[]): Promise<void> {
  const { flags } = parseArgs(argv);
  const accountId = typeof flags.account === "string" ? flags.account : undefined;

  stderr("Waiting for QR code...");

  const bot = new WeChatBot({
    accountId,
    logLevel: "ERROR",
  });

  return new Promise<void>((resolve, reject) => {
    let done = false;

    bot.on("qrcode", ({ url }) => {
      stderr("Scan the QR code with WeChat to login:");
      stderr(`QR URL: ${url}`);
    });

    bot.on("login", async (account) => {
      done = true;
      jsonOut({
        ok: true,
        accountId: account.accountId,
        baseUrl: account.baseUrl,
      });
      stderr("Login successful.");
      await bot.stop().catch(() => {});
      resolve();
    });

    bot.on("error", (err) => {
      if (!done) {
        done = true;
        jsonOut({ ok: false, error: err.message });
        bot.stop().catch(() => {});
        reject(err);
      }
    });

    bot.start().catch((err) => {
      if (!done) {
        done = true;
        jsonOut({ ok: false, error: err.message });
        reject(err);
      }
    });
  });
}
