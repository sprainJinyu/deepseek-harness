# 模型额度插件（@local/model-quota）

[返回本机 dsh 台账](../LOCAL_LEDGER.md)

<a id="v0-3-1"></a>

## 2026-11-14（v0.3.1：DS 额度改读 Magpie 网关，5h 时间不再缺失）
- **额度对不上**：面板 09:56 仍显示 91/97/99，是 11-13 23:18 的本地缓存；Magpie 网关 `GET http://127.0.0.1:3425/v1/magpie/quotas` 在 10:24 被调用时刷新上游，opencode-go 实际为 5h used 35 / 7d used 19 / Month used 9（剩余 65/81/91），readAt 随刷新前进。
- **5h 看不到时间**：`opencode-go` 窗口只有 `resetsAt`、无 `resetSecs`；客户端兜底用 `resetsAt - now` 算倒计时，缓存过期时算出 0 被静默隐藏。改为过期显式显示「已于 {time} 重置，待刷新」。
- **实现**：
  - `magpie.js` 新增 `normalizeGatewayQuotas`（网关 `{data:[...]}` → 与 quotas.json 同构）与 `readMagpieQuotasLive`（网关 1.5s 超时 → 回退文件），`formatWindow` 优先用网关下发的 `remaining`；
  - `index.js` DS 分支改用 live 读取并回传 `source`；
  - `client.js` DS 面板补「更新于」时间、>10 分钟陈旧提示与过期重置文案。
- **验证**：13/13 单测（新增网关归一、remaining 优先、网关不可用回退文件 3 项）与语法检查通过；重挂后 `/model-quota?provider=magpie-gemini&model=opencode-go/deepseek-v4.1-flash` 返回 `source=gateway`，剩余 64/81/91（5h 已于检查时继续消耗）；top-zjy 仍 400；Gemini 接口正常；3080 serve 的 client bundle（rev=22561cd7706c）已含 `resetPassed` 与「更新于」。
- **注意**：Magpie 网关刷新有节流（连续调用 readAt 不变），面板仅在打开时请求一次，符合预期。

<a id="v0-3-0"></a>

## 2026-11-13（v0.3.0：Magpie 下 DeepSeek 的 DS 额度入口，指标为剩余量）
- **需求**：给 Magpie 的 DS 模型加一个像 Gemini 一样的额度入口，展示的指标为剩余量。
- **口径**：仅支持 `opencode-go/deepseek-*`（当前 DSH 默认模型 `magpie-gemini / opencode-go/deepseek-v4.1-flash`）。`top-zjy/*` 是共享账户余额（当前为负数），不代表该模型可用额度，按用户判断不展示，仍返回 `unsupported_model`。
- **实现**：
  - `resolveQuotaTarget` 新增 `'opencode-go'` 目标：provider 以 `magpie` 开头且 model 含 `deepseek`，上游前缀为 `opencode-go/`；client 侧同名函数同步。
  - `presentMagpieDeepSeekQuota`：从 `quotas.json` 的 `opencode-go/plan*` 提取 windows，映射 5 hours/7 days/Month → 5小时/7天/本月，下发 `usedPercent` 与 `remainingPercent`。
  - `index.js` 新增分支；`client.js` 新增 `magpie-ds` 面板（`5小时 剩余 91%` + 重置倒计时）与「DS 额度」入口文案、错误态与中英文案。
- **验证**：
  - `npm run check:syntax` 通过；`npm test` 11/11 通过（新增 opencode-go 窗口换算、缺失计划、top-zjy 不再命中 等断言）。
  - 插件管理器关/开 `@local/model-quota` 重挂后：`/model-quota?provider=magpie-gemini&model=opencode-go/deepseek-v4.1-flash` 返回 `type=magpie-ds`，剩余 91%/97%/99%；`top-zjy/deepseek-v4.1-flash-1017` 400 `unsupported_model`；Gemini 接口与 `/model-quota/default` 正常。
  - 3080 实际 serve 的 `@local/model-quota/client.js`（rev=51d30a1c8c10）已含 `magpie-ds` 代码；浏览器刷新后生效。

以下为本机台账记录。日期、命令、结论与验证状态保留记录当时的语境。

<a id="v0-2-1"></a>

## 2026-11-09（model-quota 修复 Magpie 下 DeepSeek 等非 Gemini/Grok 模型误显 Gemini 额度）
- **现象**：用户在会话选择器中选择 Magpie 代理的 DeepSeek 模型（如 `DeepSeek V4.1 Flash 1017 · top-zjy`，provider 为 `magpie-anthropic`）时，输入栏左侧错误出现「Gemini 额度」入口。
- **根因**：`resolveQuotaTarget(provider, model)` 在 `client.js` 与 `magpie.js` 中包含 `if (p.includes('gemini') || p.startsWith('magpie')) return 'gemini'`，将所有 `magpie*` 开头的通道全部默认回退为 Gemini。
- **修复方案**：
  - 收紧目标判断逻辑：仅当 `model` 名明确包含 `gemini` 或 `antigravity`，或 `!model` 且 `provider` 包含 `gemini` 时才归入 `gemini`；
  - 移除 `p.startsWith('magpie')` 宽泛匹配，DeepSeek / Kimi / Qwen / Codex 等模型精准返回 `null`，客户端组件自动隐藏（`return null`），不显示多余入口。
- **验证**：
  - `npm run check:syntax` 5/5 通过；
  - `npm test` 8/8 通过（覆盖 DeepSeek、Kimi、Qwen、Codex 等模型断言）；
  - `plugin_manager set_bundle` 重新挂载后，Host 端实测 `/model-quota?provider=magpie-anthropic&model=top-zjy/deepseek-v4.1-flash-1017` 正确返回 400 `unsupported_model`；
  - Gemini（`antigravity/gemini-3.8-flash`）与 Grok（`grok/grok-4.7`）接口保持正常返回。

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

<a id="v0-2-2-remaining"></a>

## 2026-11-06 · model-quota 数据显示口径调整

- 用户反馈 Gemini 配额弹窗中显示的 12.3%、29.2%（已用量）改成剩余的值。`magpie.js` 的 `formatWindow` 计算并下发 `remainingPercent`（100 - used），`client.js` 对应更新为展示剩余百分比（86.1%、70.4%、100%）。单元测试更新并全量通过，实时接口已验证。

<a id="v0-2-2-grok-misjudge"></a>

## 2026-11-06 · model-quota 修复 Grok 被误判为 Gemini

- DSH 中多模型共用 `magpie-gemini` 路由（包含 `grok/grok-4.7` 与 `antigravity/gemini-3.8-flash`）。新增 `resolveQuotaTarget(provider, model)` 细粒度判决逻辑：模型名包含 `grok` 时精准归入 Grok 目标，入口展示「周限额」并拉取 Grok 周池配额；仅在模型为 gemini/antigravity 时展示「Gemini 额度」。切模型时自动收起面板并清空旧视图，单元测试 8/8 全绿。
