import type { OpenClawPluginApi } from "../shim/plugin-sdk.js"; // ADAPTED: openclaw/plugin-sdk → shim
import { buildChannelConfigSchema } from "../shim/plugin-sdk.js"; // ADAPTED: openclaw/plugin-sdk → shim

import { weixinPlugin } from "./channel.js"; // ADAPTED: path adjusted (now inside src/)
import { WeixinConfigSchema } from "./config/config-schema.js"; // ADAPTED: path adjusted
import { registerWeixinCli } from "./log-upload.js"; // ADAPTED: path adjusted
import { setWeixinRuntime } from "./runtime.js"; // ADAPTED: path adjusted

const plugin = {
  id: "openclaw-weixin",
  name: "Weixin",
  description: "Weixin channel (getUpdates long-poll + sendMessage)",
  configSchema: buildChannelConfigSchema(WeixinConfigSchema),
  register(api: OpenClawPluginApi) {
    if (!api?.runtime) {
      throw new Error("[weixin] api.runtime is not available in register()");
    }
    setWeixinRuntime(api.runtime);

    api.registerChannel({ plugin: weixinPlugin });
    api.registerCli(({ program, config }) => registerWeixinCli({ program, config }), {
      commands: ["openclaw-weixin"],
    });
  },
};

export default plugin;
