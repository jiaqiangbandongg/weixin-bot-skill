# 安装 weixin-bot-skill

## 1. 安装 CLI

```bash
npm install -g weixin-bot-skill
```

## 2. 安装 Skills

```bash
weixin install --skills
```

自动检测 Agent 环境（Claude Code / Gemini / Codex / Cursor / Windsurf 等 14 种），把 Skill 文件复制到对应目录。

## 3. 登录微信

```bash
weixin login
```

终端会显示二维码，用微信扫码即可。

## 4. 开始使用

```bash
weixin messages --watch
```

监听新消息。收到消息后用 `weixin send` 回复：

```bash
weixin send "你好！" --to <userId> --context-token <token>
```

## 验证安装

```bash
weixin status
```

## 卸载

```bash
npm uninstall -g weixin-bot-skill
```

## 所有命令

```bash
weixin --help
```
