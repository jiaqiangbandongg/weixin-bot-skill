# weixin-bot-skill

让你的 AI Agent 收发微信消息。CLI + Skills，开箱即用。

[English](./README.en.md)

## 让你的 AI 快速安装（推荐）

> 🪄 **把这个复制给你的 AI，它会帮你完成剩余的安装步骤：**

```
根据 https://github.com/jiaqiangbandongg/weixin-bot-skill/blob/main/INSTALL.md 帮我安装 weixin-bot-skill
```

## 人类手工安装（不推荐）

见 [INSTALL.md](./INSTALL.md)

## 快速开始

```bash
weixin login                              # 扫码登录
weixin messages --watch                   # 监听新消息
weixin send "你好！" --to <user> --context-token <token>
```

## 为什么用 CLI + Skills？

> 现代编程 Agent 越来越倾向于 CLI 而非 MCP，因为 CLI 调用更省 token。
> — *Microsoft Playwright 团队*

- ✅ **任何 AI Agent** 只要能跑 bash 就能用
- ✅ **Skills (SKILL.md)** 自动教会 Agent 所有命令
- ✅ **JSON stdout** 给 Agent，人类信息走 stderr
- ✅ **最小改动** 跟踪上游，官方更新时轻松同步

## 命令参考

### 认证

```bash
weixin login                    # 扫码登录
weixin logout                   # 清除凭据
weixin status                   # 登录状态
weixin accounts                 # 已登录账号列表
```

### 发送消息

```bash
weixin send "你好" --to <user> --context-token <token>
weixin send-image ./photo.jpg --to <user> --context-token <token>
weixin send-video ./clip.mp4 --to <user> --context-token <token>
weixin send-file ./doc.pdf --to <user> --context-token <token>
weixin send-voice ./audio.wav --to <user> --context-token <token>
weixin typing --to <user>                # 显示"正在输入…"
weixin typing --to <user> --stop         # 取消输入状态
```

### 接收消息

```bash
weixin messages                  # 拉取最新消息（JSON 数组）
weixin messages --watch          # 持续监听（NDJSON，每条一行）
weixin messages --limit 10       # 限制条数
```

### 媒体

```bash
weixin download <url>            # 下载 + 解密 CDN 媒体
weixin upload <path> --to <user> # 上传文件
```

### 配置

```bash
weixin config                    # 查看配置
weixin install --skills          # 安装 Agent Skills
```

## 输出格式

| 流 | 格式 | 对象 |
|----|------|------|
| stdout | JSON | Agent / 脚本 |
| stderr | 人类文本 | 你 |

## 退出码

| 码 | 含义 |
|----|------|
| 0 | 成功 |
| 1 | 参数错误 |
| 2 | 未登录 |
| 3 | 网络 / API 错误 |

## 关于

基于微信官方 AI Bot 插件 [`@tencent-weixin/openclaw-weixin`](https://www.npmjs.com/package/@tencent-weixin/openclaw-weixin) 最小改动提取，持续跟踪上游更新。

## 架构

```
weixin-bot-skill/
├── cli/               # CLI 命令（纯新增）
├── skills/            # Agent SKILL.md + 参考文档（纯新增）
├── shim/              # openclaw/plugin-sdk 适配层（纯新增）
├── src/               # 上游代码（3 文件改了 8 行 import）
└── upstream/          # 上游版本快照（用于 diff 同步）
```

## 许可

MIT
