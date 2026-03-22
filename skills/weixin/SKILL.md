---
name: weixin
description: Send and receive WeChat messages via the weixin CLI tool
allowed-tools: Bash
---

# WeChat Bot Skill

Control a WeChat Bot account from the command line. Send messages, receive messages, send media files, and manage authentication.

## Quick Start

```bash
# Login (scan QR code with WeChat)
weixin login

# Watch for incoming messages (JSON per line)
weixin messages --watch

# Reply to a user (contextToken from the inbound message)
weixin send "Hello!" --to <userId> --context-token <token>
```

## Prerequisites

- Node.js >= 22
- The `weixin` CLI installed globally or via npx
- A WeChat account that has been authorized for bot access

## Command Reference

### Authentication

```bash
# QR code login — displays QR in terminal, outputs JSON on success
weixin login

# Check login status
weixin status

# List all registered accounts
weixin accounts

# Logout (clear credentials)
weixin logout
weixin logout --account <accountId>
```

### Sending Messages

All send commands require `--to <userId>` and `--context-token <token>`.
The context token comes from an inbound message (see Receiving below).

```bash
# Send text
weixin send "Your message here" --to <userId> --context-token <token>

# Send image
weixin send-image ./photo.jpg --to <userId> --context-token <token>

# Send video
weixin send-video ./clip.mp4 --to <userId> --context-token <token>

# Send file
weixin send-file ./document.pdf --to <userId> --context-token <token>

# Send voice
weixin send-voice ./audio.mp3 --to <userId> --context-token <token>

# Typing indicator
weixin typing --to <userId>
weixin typing --to <userId> --stop
```

### Receiving Messages

```bash
# Poll for recent messages (returns JSON array, exits)
weixin messages

# Stream messages continuously (one JSON object per line, NDJSON)
weixin messages --watch

# Limit number of messages
weixin messages --limit 10
weixin messages --watch --limit 50
```

Each message is a JSON object:
```json
{
  "id": "msg-123",
  "from": "user-abc",
  "type": "text",
  "text": "Hello!",
  "timestamp": 1711234567890,
  "contextToken": "ct_xxx",
  "accountId": "my-bot-id"
}
```

**Important:** Save the `contextToken` — you need it to reply to this user.

### Media

```bash
# Download a remote URL to local file
weixin download <url> --out ./downloads

# Upload a file to CDN
weixin upload ./image.png --to <userId>
```

### Configuration

```bash
# View current config (state dir, active account, etc.)
weixin config

# Install skills to detected agent environments
weixin install --skills
```

## Common Workflows

### Echo Bot (reply to every message)

```bash
# In a bash loop:
weixin messages --watch | while IFS= read -r msg; do
  from=$(echo "$msg" | jq -r '.from')
  text=$(echo "$msg" | jq -r '.text')
  token=$(echo "$msg" | jq -r '.contextToken')
  type=$(echo "$msg" | jq -r '.type')

  if [ "$type" = "text" ]; then
    weixin send "You said: $text" --to "$from" --context-token "$token"
  fi
done
```

### Monitor and Respond Selectively

```bash
# Watch messages, filter for specific user
weixin messages --watch | while IFS= read -r msg; do
  from=$(echo "$msg" | jq -r '.from')
  if [ "$from" = "target-user-id" ]; then
    text=$(echo "$msg" | jq -r '.text')
    token=$(echo "$msg" | jq -r '.contextToken')
    # Process and respond
    response="Processed: $text"
    weixin send "$response" --to "$from" --context-token "$token"
  fi
done
```

### Send Image with Caption

```bash
# Upload image, then reference in send
weixin send-image ./chart.png --to user123 --context-token "$TOKEN"
```

### Multi-turn Conversation

```bash
# The contextToken updates with each message exchange.
# Always use the most recent contextToken from the last inbound message.
weixin messages --watch | while IFS= read -r msg; do
  from=$(echo "$msg" | jq -r '.from')
  token=$(echo "$msg" | jq -r '.contextToken')  # Always use latest

  # Your logic here...
  weixin send "Response" --to "$from" --context-token "$token"
done
```

## Output Format

- All commands output JSON to **stdout**
- Human-readable status messages go to **stderr**
- `--watch` mode outputs NDJSON (one JSON object per line)

## Exit Codes

| Code | Meaning |
|------|---------|
| 0 | Success |
| 1 | Invalid arguments or missing parameters |
| 2 | Not logged in (run `weixin login`) |
| 3 | Network or API error |

## Global Options

| Option | Description |
|--------|-------------|
| `--account <id>` | Use a specific account |
| `--help` | Show help |
| `--version` | Show version |

## Tips for AI Agents

1. Always parse stdout as JSON. Status messages are on stderr.
2. Save the `contextToken` from each inbound message — it's required for replies.
3. Use `weixin messages --watch` in a background process for continuous monitoring.
4. Context tokens may expire — always use the most recent one from the target user.
5. Check `weixin status` before sending to verify login state.
