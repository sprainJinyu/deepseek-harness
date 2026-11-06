# 模型额度插件（@local/model-quota）

[返回本机 dsh 台账](../LOCAL_LEDGER.md)

以下为本机台账记录。日期、命令、结论与验证状态保留记录当时的语境。

<a id="v0-2-0"></a>

## 2026-11-06（model-quota v0.2.0：由 grok-quota 升级为通用模型配额入口）
- **背景与更名**：原 `@local/grok-quota` 仅服务于 Grok 模型。随着本机通过 Magpie 接入 Antigravity（Google AI Pro）等订阅通道，将其重构升级为通用模型配额插件 `@local/model-quota`（v0.2.0）。
- **源码**：`/Users/zjy/Developer/personal/dev-playbook/agents/general-agent/dsh-plugins/model-quota/`（通过 `plugin_manager install_bundle` 装入 web profile，行 `model-quota`）。
- **槽位与外观**：挂载在 `conversation.input.right`，order 14（紧挨 Codex 订阅配额入口左侧），高 28px，继承 Design System 变量（`--dsw-*`）。
- **多模型自适应机制**：
  - **Grok（`grok-build`）**：按钮文案「周限额」，点击请求 Host 端 `/model-quota?provider=grok-build`，提取 Grok 本地登录票据向 billing proxy 获取 SuperGrok 周池与各产品用量，保留兼容路由 `/grok-quota`。
  - **Magpie Gemini（`magpie-gemini`）**：按钮文案「Gemini 额度」，点击请求 Host 端 `/model-quota?provider=magpie-gemini`，直接读取本地 `~/.config/magpie/quotas.json`，秒级提取 Antigravity（Google AI Pro）下 Gemini 池（5小时、7天）与 Claude & GPT 池的实时已用百分比、重置倒计时与绝对时间，0 外部网络请求。
  - **其他模型**：自动隐藏按钮，不占输入栏空间。
- **验证**：
  - `npm run check:syntax` 5/5 通过；
  - `npm test` 6/6 单测通过；
  - Host 实时接口验证：`curl http://127.0.0.1:3080/model-quota?provider=magpie-gemini` 正常返回 Antigravity 配额；`curl http://127.0.0.1:3080/grok-quota` 兼容路由通过；
  - live Slots 查询：`conversation.input.right` 下 `model-quota`（order 14）active 生效。
