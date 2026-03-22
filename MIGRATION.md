# MIGRATION.md — 上游同步指南

本文档记录从 `@tencent-weixin/openclaw-weixin` 到 `weixin-bot-skill` 的所有变更，以及如何同步上游更新。

## 当前跟踪版本

- **上游包**: `@tencent-weixin/openclaw-weixin`
- **当前版本**: v1.0.2
- **上游快照**: `upstream/v1.0.2/`

## 策略

**核心原则：最小改动（Minimum Changes）**

- 上游每个版本的源码保存在 `upstream/vX.Y.Z/` 目录
- `src/` 中的文件从上游复制而来，**仅修改 import 路径**
- 新增 `shim/` 层模拟 `openclaw/plugin-sdk` 接口，原始业务逻辑零改动
- `cli/`、`skills/` 是纯新增文件，不碰上游代码

## 同步上游新版本

```bash
# 1. 下载新版本
npm pack @tencent-weixin/openclaw-weixin@NEW_VERSION
mkdir -p upstream/vNEW
tar xzf tencent-weixin-openclaw-weixin-NEW_VERSION.tgz -C upstream/vNEW --strip-components=1

# 2. 对比变更
diff -r upstream/v1.0.2/src/ upstream/vNEW/src/

# 3. 把变更应用到 src/（只有 3 个文件有 shim import，冲突概率极低）

# 4. 更新本文件的"当前跟踪版本"

# 5. 验证
npm run typecheck && weixin --help
```

## 新增文件

| 文件 | 用途 |
|------|------|
| `shim/plugin-sdk.ts` | 模拟 `openclaw/plugin-sdk` 全部导出符号（类型 + 函数） |
| `shim/plugin-sdk-core.ts` | 模拟 `openclaw/plugin-sdk/core` 导出 |
| `shim/runtime.ts` | `createStandaloneRuntime()` 工厂，将 AI dispatch 替换为用户回调 |
| `index.ts` | `WeChatBot` 类 — EventEmitter 入口，封装登录/消息/媒体发送 |
| `examples/basic.ts` | 基础使用示例 |

## 修改的 src/ 文件

以下文件**仅修改了 import 路径**，从 `"openclaw/plugin-sdk"` 改为 `"../shim/plugin-sdk.js"` 或 `"../../shim/plugin-sdk.js"`，每处改动均有 `// ADAPTED` 注释标记。

### 深度 1（`../shim/plugin-sdk.js`）

| 文件 | 改动行 | 说明 |
|------|--------|------|
| `src/runtime.ts` | L1 | `PluginRuntime` 类型导入路径 |
| `src/channel.ts` | L3, L4 | `ChannelPlugin`, `OpenClawConfig`, `normalizeAccountId` 导入路径 |
| `src/log-upload.ts` | L4 | `OpenClawConfig` 类型导入路径 |

### 深度 2（`../../shim/plugin-sdk.js`）

| 文件 | 改动行 | 说明 |
|------|--------|------|
| `src/auth/accounts.ts` | L4, L5 | `normalizeAccountId`, `OpenClawConfig` 导入路径 |
| `src/auth/pairing.ts` | L4 | `withFileLock` 导入路径 |
| `src/monitor/monitor.ts` | L1, L25 | `ChannelAccountSnapshot`, `PluginRuntime` 导入路径 + inline import type |
| `src/messaging/process-message.ts` | L3-9, L39 | 大量 shim 符号导入路径 + inline import type |
| `src/messaging/send.ts` | L1, L2 | `ReplyPayload`, `stripMarkdown` 导入路径 |

### 特殊文件

| 文件 | 来源 | 改动说明 |
|------|------|----------|
| `src/plugin-entry.ts` | `original/index.ts` | openclaw 导入路径 + 内部相对路径调整（`./src/` → `./`） |
| `src/auth/login-qr.ts` | L71 | 添加 `as QRCodeResponse` 类型断言（TypeScript strict 模式要求） |

## shim 层设计要点

### plugin-sdk.ts 导出的符号

**类型（透传或简化定义）：**
- `PluginRuntime` / `PluginChannelRuntime` — 运行时接口
- `OpenClawConfig` — 配置类型（简化为 `Record<string, any>`）
- `OpenClawPluginApi` — 插件注册 API
- `ChannelPlugin` — 频道插件接口
- `ChannelAccountSnapshot` — 账号快照
- `ReplyPayload` — 回复消息体

**函数（stub 或简化实现）：**
- `normalizeAccountId(id)` → 直接返回 id
- `buildChannelConfigSchema(schema)` → 直接返回 schema
- `stripMarkdown(text)` → 去除基本 markdown 标记
- `withFileLock(path, fn)` → 直接执行 fn（单进程场景）
- `createTypingCallbacks()` → 返回 noop 回调
- `resolveSenderCommandAuthorizationWithRuntime()` → 始终授权
- `resolveDirectDmAuthorizationOutcome()` → 始终允许
- `resolvePreferredOpenClawTmpDir()` → 返回 os.tmpdir()

### runtime.ts — 运行时替换

`createStandaloneRuntime()` 创建的 `PluginRuntime` 中：

- `channel.media.saveMediaBuffer` → 保存到本地文件系统
- `channel.routing.resolveAgentRoute` → 返回默认路由
- `channel.session.*` → 空操作
- `channel.reply.dispatchReplyFromConfig` → **调用用户 onMessage 回调**（核心桥接点）
- `channel.reply.finalizeInboundContext` → 恒等函数
- `channel.reply.createReplyDispatcherWithTyping` → 直通 dispatcher

## tsconfig.json 关键配置

```json
{
  "strict": true,
  "noImplicitAny": false
}
```

`noImplicitAny: false` 是必要的，因为原始代码的 ChannelPlugin 等泛型参数在脱离 OpenClaw 类型环境后会产生 implicit any。这是刻意的兼容选择。

## 后续同步更新指南

当 `@tencent-weixin/openclaw-weixin` 发布新版本时：

1. **获取新版源码**，放入 `original/` 目录覆盖
2. **对比差异**：
   ```bash
   diff -r original/src/ src/ --exclude='plugin-entry.ts' | grep -v 'ADAPTED'
   ```
   应该只看到 import 路径差异。如果新版有实质性代码改动，会清晰显示出来。
3. **合并新代码**：
   - 对于未修改的文件（如 `src/cdn/`, `src/media/`, `src/storage/`, `src/util/`）：直接覆盖
   - 对于仅改了 import 的文件：复制新版后重新执行 import 替换
   - 如果新版引入了新的 `openclaw/plugin-sdk` 符号：在 `shim/plugin-sdk.ts` 中补充
4. **验证**：`npx tsc --noEmit` 确认编译通过
5. **更新本文档**：记录新版本号和额外的改动

## 未改动的 src/ 文件（可直接覆盖更新）

以下文件从 original 直接复制，无任何修改：

- `src/api/api.ts`, `types.ts`, `session-guard.ts`, `config-cache.ts`
- `src/cdn/aes-ecb.ts`, `cdn-url.ts`, `cdn-upload.ts`, `pic-decrypt.ts`, `upload.ts`
- `src/media/media-download.ts`, `silk-transcode.ts`, `mime.ts`
- `src/messaging/inbound.ts`, `send-media.ts`, `slash-commands.ts`, `error-notice.ts`, `debug-mode.ts`
- `src/storage/state-dir.ts`, `sync-buf.ts`
- `src/util/logger.ts`, `redact.ts`, `random.ts`
- `src/config/config-schema.ts`
- `src/vendor.d.ts`
