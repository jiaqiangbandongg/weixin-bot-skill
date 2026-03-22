#!/usr/bin/env node

import { loginCommand } from "./commands/login.js";
import { sendTextCommand, sendImageCommand, sendVideoCommand, sendFileCommand, sendVoiceCommand, typingCommand } from "./commands/send.js";
import { messagesCommand } from "./commands/messages.js";
import { downloadCommand, uploadCommand } from "./commands/media.js";
import { statusCommand, accountsCommand, logoutCommand, configCommand } from "./commands/config.js";
import { installCommand } from "./commands/install.js";

const VERSION = "0.2.0";

const HELP = `weixin — WeChat Bot CLI for AI agents

USAGE
  weixin <command> [options]

COMMANDS
  Authentication:
    login                              QR code login (scan with WeChat)
    logout [--account <id>]            Logout (clear saved credentials)
    status [--account <id>]            Check login status
    accounts                           List all registered accounts

  Messaging:
    send "<text>" --to <userId>        Send text message
      --context-token <token>            Context token (from inbound message)
    send-image <path> --to <userId>    Send image
    send-video <path> --to <userId>    Send video
    send-file <path> --to <userId>     Send file
    send-voice <path> --to <userId>    Send voice message
    typing --to <userId>               Send typing indicator
    typing --to <userId> --stop        Cancel typing indicator

  Receiving:
    messages                           Poll for recent messages (JSON array)
    messages --watch                   Stream messages (NDJSON, one per line)
    messages --limit <n>               Limit number of messages

  Media:
    download <url> [--out <dir>]       Download remote media to local file
    upload <path> --to <userId>        Upload file to CDN

  Configuration:
    config                             Show current configuration
    install --skills                   Install agent skills (SKILL.md)

GLOBAL OPTIONS
  --account <id>                       Use specific account
  --help, -h                           Show this help
  --version, -v                        Show version

OUTPUT FORMAT
  All commands output JSON to stdout.
  Human-readable status messages go to stderr.
  Each message in --watch mode is a single JSON line (NDJSON).

EXIT CODES
  0  Success
  1  Invalid arguments or missing parameters
  2  Not logged in (run: weixin login)
  3  Network or API error

MESSAGE JSON SCHEMA
  {
    "id": "string",           // Message ID
    "from": "string",         // Sender userId
    "type": "text|image|voice|video|file",
    "text": "string",         // Message text or voice-to-text
    "timestamp": 1234567890,  // Unix timestamp (ms)
    "mediaPath": "string?",   // Local path to downloaded media
    "mediaType": "string?",   // MIME type
    "contextToken": "string", // Required for replies — pass to --context-token
    "accountId": "string"     // Account ID
  }

WORKFLOW EXAMPLE
  # 1. Login
  weixin login

  # 2. Watch for messages (in background or separate process)
  weixin messages --watch

  # 3. Reply to a user (contextToken from step 2)
  weixin send "Hello!" --to user123 --context-token <token>

  # 4. Send media
  weixin send-image ./photo.jpg --to user123 --context-token <token>

CONTEXT TOKEN
  WeChat requires a context token to associate replies with conversations.
  The token is included in each inbound message JSON ("contextToken" field).
  Pass it via --context-token when sending, or let the CLI auto-load it
  from the persistent store (populated by "messages --watch").

ENVIRONMENT VARIABLES
  OPENCLAW_LOG_LEVEL    Log level: TRACE|DEBUG|INFO|WARN|ERROR (default: ERROR)
  WEIXIN_BOT_TMP_DIR    Temp directory for media files

VERSION
  weixin-bot-sdk v${VERSION}
`;

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const command = args[0];
  const rest = args.slice(1);

  if (!command || command === "--help" || command === "-h") {
    process.stderr.write(HELP);
    process.exit(0);
  }

  if (command === "--version" || command === "-v") {
    console.log(VERSION);
    process.exit(0);
  }

  try {
    switch (command) {
      case "login":
        await loginCommand(rest);
        break;
      case "logout":
        await logoutCommand(rest);
        break;
      case "status":
        await statusCommand(rest);
        break;
      case "accounts":
        await accountsCommand(rest);
        break;
      case "send":
        await sendTextCommand(rest);
        break;
      case "send-image":
        await sendImageCommand(rest);
        break;
      case "send-video":
        await sendVideoCommand(rest);
        break;
      case "send-file":
        await sendFileCommand(rest);
        break;
      case "send-voice":
        await sendVoiceCommand(rest);
        break;
      case "typing":
        await typingCommand(rest);
        break;
      case "messages":
        await messagesCommand(rest);
        break;
      case "download":
        await downloadCommand(rest);
        break;
      case "upload":
        await uploadCommand(rest);
        break;
      case "config":
        await configCommand(rest);
        break;
      case "install":
        await installCommand(rest);
        break;
      default:
        process.stderr.write(`Unknown command: ${command}\n\nRun "weixin --help" for usage.\n`);
        process.exit(1);
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    process.stderr.write(`Error: ${msg}\n`);
    process.exit(3);
  }

  process.exit(0);
}

main();
