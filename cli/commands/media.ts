import path from "node:path";
import { stderr, jsonOut, parseArgs, requireAccount } from "../helpers.js";
import { uploadFileToWeixin } from "../../src/cdn/upload.js";
import { downloadRemoteImageToTemp } from "../../src/cdn/upload.js";

export async function downloadCommand(argv: string[]): Promise<void> {
  const { flags, positional } = parseArgs(argv);
  const url = positional[0];
  const outDir = typeof flags.out === "string" ? flags.out : "/tmp/weixin-bot/downloads";

  if (!url) {
    jsonOut({ ok: false, error: "Usage: weixin download <url> [--out <dir>]" });
    process.exit(1);
  }

  requireAccount(typeof flags.account === "string" ? flags.account : undefined);
  stderr(`Downloading ${url}...`);

  try {
    const filePath = await downloadRemoteImageToTemp(url, path.resolve(outDir));
    jsonOut({ ok: true, path: filePath });
  } catch (err) {
    jsonOut({ ok: false, error: `Download failed: ${err instanceof Error ? err.message : String(err)}` });
    process.exit(3);
  }
}

export async function uploadCommand(argv: string[]): Promise<void> {
  const { flags, positional } = parseArgs(argv);
  const filePath = positional[0];
  const to = flags.to;

  if (!filePath || typeof to !== "string") {
    jsonOut({ ok: false, error: "Usage: weixin upload <path> --to <userId>" });
    process.exit(1);
  }

  const account = requireAccount(typeof flags.account === "string" ? flags.account : undefined);
  stderr(`Uploading ${filePath}...`);

  try {
    const result = await uploadFileToWeixin({
      filePath: path.resolve(filePath),
      toUserId: to,
      opts: { baseUrl: account.baseUrl, token: account.token },
      cdnBaseUrl: account.cdnBaseUrl,
    });
    jsonOut({
      ok: true,
      filekey: result.filekey,
      fileSize: result.fileSize,
      fileSizeCiphertext: result.fileSizeCiphertext,
      downloadParam: result.downloadEncryptedQueryParam,
    });
  } catch (err) {
    jsonOut({ ok: false, error: `Upload failed: ${err instanceof Error ? err.message : String(err)}` });
    process.exit(3);
  }
}
