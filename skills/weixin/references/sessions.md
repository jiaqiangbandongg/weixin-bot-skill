# Session Management Reference

## Authentication Flow

### QR Code Login

```bash
weixin login
```

1. CLI requests a QR code URL from the WeChat API
2. QR code is displayed in the terminal
3. User scans the QR code with WeChat mobile app
4. CLI polls for login confirmation (up to 8 minutes timeout)
5. On success, bot token and account ID are saved locally

### Output on Success
```json
{
  "ok": true,
  "accountId": "normalized-account-id",
  "baseUrl": "https://ilinkai.weixin.qq.com"
}
```

## Credential Storage

Credentials are stored in the OpenClaw state directory:

```
~/.openclaw/state/openclaw-weixin/
├── accounts.json          # List of registered account IDs
└── accounts/
    └── <accountId>.json   # Per-account credentials
```

Each account file contains:
```json
{
  "token": "bot_session_token",
  "savedAt": "2024-01-01T00:00:00.000Z",
  "baseUrl": "https://ilinkai.weixin.qq.com",
  "userId": "weixin_user_id"
}
```

Credential files are chmod 600 (owner-only read/write).

## Session Status

```bash
weixin status
```

Output when logged in:
```json
{
  "loggedIn": true,
  "accountId": "my-bot-id",
  "baseUrl": "https://ilinkai.weixin.qq.com",
  "userId": "wxid_xxx"
}
```

Output when not logged in:
```json
{"loggedIn": false}
```

## Multiple Accounts

The CLI supports multiple WeChat bot accounts:

```bash
# List all accounts
weixin accounts

# Use a specific account
weixin status --account my-other-bot
weixin send "Hi" --to user123 --account my-other-bot --context-token <token>
```

## Logout

```bash
# Logout current/all accounts
weixin logout

# Logout specific account
weixin logout --account <accountId>
```

This removes the saved token. The session may still be valid on the server side until it expires.

## Session Expiry

- Bot tokens can expire if unused for an extended period
- If a session expires during operation, the CLI will report an error
- Re-login with `weixin login` to get a fresh token
- The `messages --watch` command handles temporary session pauses automatically

## Context Token Store

Context tokens are persisted at:
```
~/.openclaw/state/openclaw-weixin/context-tokens.json
```

This file is automatically updated when receiving messages via `weixin messages --watch`.
The stored tokens allow `weixin send` to work without explicitly passing `--context-token`.
