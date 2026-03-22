# weixin-bot-skill

Let your AI Agent send and receive WeChat messages. CLI + Skills, works out of the box.

[中文文档](./README.md)

## Let Your AI Install It (Recommended)

> 🪄 **Copy this to your AI — it'll handle the rest:**

```
Follow https://github.com/jiaqiangbandongg/weixin-bot-skill/blob/main/INSTALL.md to install weixin-bot-skill
```

## Manual Install for Humans (Not Recommended)

See [INSTALL.md](./INSTALL.md)

## Quick Start

```bash
weixin login                              # scan QR with WeChat
weixin messages --watch                   # stream incoming messages
weixin send "Hello!" --to <user> --context-token <token>
```

## Why CLI + Skills?

> Modern coding agents increasingly favor CLI-based workflows over MCP because CLI invocations are more token-efficient.
> — *Microsoft Playwright Team*

- ✅ **Any AI agent** that can run bash can use it
- ✅ **Skills (SKILL.md)** auto-teach agents all commands
- ✅ **JSON stdout** for agents, human messages on stderr
- ✅ **Minimal changes** tracking upstream — easy sync on updates

## Command Reference

### Authentication

```bash
weixin login                    # QR login
weixin logout                   # clear credentials
weixin status                   # check login status
weixin accounts                 # list accounts
```

### Sending

```bash
weixin send "Hello" --to <user> --context-token <token>
weixin send-image ./photo.jpg --to <user> --context-token <token>
weixin send-video ./clip.mp4 --to <user> --context-token <token>
weixin send-file ./doc.pdf --to <user> --context-token <token>
weixin send-voice ./audio.wav --to <user> --context-token <token>
weixin typing --to <user>
weixin typing --to <user> --stop
```

### Receiving

```bash
weixin messages                  # poll (JSON array)
weixin messages --watch          # stream (NDJSON)
weixin messages --limit 10
```

### Media

```bash
weixin download <url>
weixin upload <path> --to <user>
```

### Config

```bash
weixin config
weixin install --skills
```

## Output

| Stream | Format | Audience |
|--------|--------|----------|
| stdout | JSON | Agents / scripts |
| stderr | Human text | You |

## Exit Codes

| Code | Meaning |
|------|---------|
| 0 | Success |
| 1 | Invalid arguments |
| 2 | Not logged in |
| 3 | Network / API error |

## About

Minimal fork of the official WeChat AI Bot plugin [`@tencent-weixin/openclaw-weixin`](https://www.npmjs.com/package/@tencent-weixin/openclaw-weixin), continuously tracking upstream updates.

## Architecture

```
weixin-bot-skill/
├── cli/               # CLI commands (pure addition)
├── skills/            # Agent SKILL.md + references (pure addition)
├── shim/              # openclaw/plugin-sdk shim (pure addition)
├── src/               # Upstream code (3 files, 8 lines changed)
└── upstream/          # Upstream version snapshots (for diffing)
```

## License

MIT
