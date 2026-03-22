# Messaging Reference

## Sending Text Messages

```bash
weixin send "<text>" --to <userId> --context-token <token>
```

### Parameters
- `<text>` — The message content (first positional argument)
- `--to <userId>` — Recipient's WeChat user ID
- `--context-token <token>` — Context token from the most recent inbound message from this user

### Output
```json
{"ok": true, "messageId": "openclaw-weixin-abc123"}
```

### Error Cases
- Missing context token: exit code 1
- Not logged in: exit code 2
- API error: exit code 3

## Sending Media

All media commands share the same pattern:

```bash
weixin send-image <path> --to <userId> --context-token <token>
weixin send-video <path> --to <userId> --context-token <token>
weixin send-file <path> --to <userId> --context-token <token>
weixin send-voice <path> --to <userId> --context-token <token>
```

Optional: `--caption <text>` to include a text message with the media.

Files are automatically uploaded to the WeChat CDN, encrypted, and sent.

### Supported Formats
- **Image:** jpg, png, gif, webp
- **Video:** mp4, mov, avi
- **Voice:** mp3, wav, amr, silk
- **File:** any file type

## Receiving Messages

### One-shot Poll

```bash
weixin messages
weixin messages --limit 10
```

Returns a JSON array of messages, then exits.

### Continuous Watch

```bash
weixin messages --watch
weixin messages --watch --limit 100
```

Outputs one JSON object per line (NDJSON format). Runs until Ctrl+C or `--limit` is reached.

### Message Schema

```json
{
  "id": "string",
  "from": "string",
  "type": "text | image | voice | video | file",
  "text": "string",
  "timestamp": 1711234567890,
  "mediaPath": "/tmp/weixin-bot/media/file.jpg",
  "mediaType": "image/jpeg",
  "contextToken": "ct_abc123",
  "accountId": "bot-account-id"
}
```

### Message Types
| Type | Description | `text` field | `mediaPath` |
|------|-------------|-------------|-------------|
| `text` | Plain text | Message content | — |
| `image` | Image | Caption (if any) | Local path to downloaded image |
| `voice` | Voice message | Transcribed text | Local path to audio file |
| `video` | Video | Caption (if any) | Local path to video file |
| `file` | File attachment | File description | Local path to downloaded file |

## Typing Indicators

```bash
# Show typing indicator
weixin typing --to <userId>

# Cancel typing indicator
weixin typing --to <userId> --stop
```

Typing indicators are best-effort and may silently fail.

## Context Token

The context token is a critical concept for WeChat messaging:

1. Each inbound message includes a `contextToken`
2. This token must be passed when replying to maintain conversation context
3. Tokens may change with each message — always use the most recent one
4. Without a valid context token, sends will fail
5. The CLI persists tokens to disk when using `messages --watch`
6. You can also explicitly pass `--context-token` on each send command
