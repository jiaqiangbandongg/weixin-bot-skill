/**
 * 基础示例：扫码登录 + 收发消息
 *
 * 运行: npx tsx examples/basic.ts
 */
import { WeChatBot } from "../index.js";

const bot = new WeChatBot({
  dataDir: ".webot-data",
  logLevel: "INFO",
});

bot.on("qrcode", ({ url }) => {
  console.log(`\n请用微信扫描二维码登录:\n${url}\n`);
});

bot.on("login", (account) => {
  console.log(`✅ 登录成功: ${account.accountId}`);
});

bot.on("ready", () => {
  console.log("🤖 Bot 已启动，等待消息...");
});

bot.on("message.text", async (msg) => {
  console.log(`📩 [${msg.from}] ${msg.text}`);

  if (msg.text === "ping") {
    await msg.reply("pong!");
    return;
  }

  await msg.reply(`你说了: ${msg.text}`);
});

bot.on("message.image", async (msg) => {
  console.log(`🖼️  收到图片 from=${msg.from} path=${msg.mediaPath}`);
  await msg.reply("图片已收到！");
});

bot.on("message.voice", async (msg) => {
  console.log(`🎤 收到语音 from=${msg.from} text=${msg.text}`);
  if (msg.text) {
    await msg.reply(`你说了: ${msg.text}`);
  } else {
    await msg.reply("收到语音消息");
  }
});

bot.on("error", (err) => {
  console.error("❌ 错误:", err.message);
});

bot.on("stop", () => {
  console.log("Bot 已停止");
});

// 优雅退出
process.on("SIGINT", async () => {
  console.log("\n正在停止...");
  await bot.stop();
  process.exit(0);
});

await bot.start();
