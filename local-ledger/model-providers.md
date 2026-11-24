# 模型提供方与路由（magpie-local）

[返回本机 dsh 台账](../LOCAL_LEDGER.md)

<a id="status"></a>

## 当前状态（2026-11-17）

- **唯一在用**：`magpie-local`（即 `magpie-gemini`），`api: openai-completions`、`baseURL: http://127.0.0.1:3425/v1`、静态 `Authorization: Bearer magpie`；默认模型 `magpie-gemini/top-zjy/deepseek-v4.1-flash-1017`（`contextWindow: 1048576`、`maxTokens: 32768`）。
- **配置落点**：`~/.dsh/profiles/web/cordis.patch.yml`（UI 改动走 host 写盘回落到 patch；批量改文件会被 auto-mode 按「不可逆本地破坏」拦截）。

## 关键坑（都是真踩过的）

- **magpie 会回写**：只要 magpie 与 dsh 保持连接，它检测到漂移就重写 `agent-default-model` 与 `magpie` / `magpie-responses` / `magpie-anthropic` 三块 provider（`~/Library/Logs/magpie/app.log` 的 `wrote dsh's route again`）。UI 里删掉的会被写回。
- **彻底断开**：`magpie dsh default` 断开并按 `stash.json` 恢复，之后再把默认模型手工指回 ds4.1；断开后要观察 150 秒确认 mtime 不再变。
- **切协议要先清 compat**：`api: openai-responses` 时 `supportsStore`、`maxTokensField`、`thinkingFormat`、`supportsUsageInStreaming` 都属于 completions-only，会被 `catalog.ts` 的 compat gate 拒；只留 `supportsDeveloperRole: false`。
- 设置页保存会用旧快照把 `agent-default-model` 写回旧值，改完必须 `dsh --profile web --dump-config` 复核。

## 明细

<a id="d1109-01"></a>

## 2026-11-09 · dsh 模型提供方收敛为 magpie-local

- 只保留 `magpie-local`（即 `magpie-gemini`，`api: openai-completions`、`baseURL: http://127.0.0.1:3425/v1`、静态 `Authorization: Bearer magpie`），其 models 从 2 个增至 3 个，新增 `top-zjy/deepseek-v4.1-flash-1017`（`contextWindow: 1048576`、`maxTokens: 32768`）；`agent-default-model` 改为 `magpie-gemini` / `top-zjy/deepseek-v4.1-flash-1017`，`dsh --profile web --dump-config` 通过。magpie 15:12 自动写入的 `magpie` / `magpie-responses` / `magpie-anthropic` 三个 provider 已由用户在 dsh 设置页删除（UI 变更走 host 写盘并落回 patch；批量改文件被 auto-mode 按「不可逆本地破坏」拦截，改走 UI）。删后核验：`dsh --profile web --dump-config` exit 0，仅剩 `top-zjy` / `top-zjy-oai` / `top-xc` / `top-dhm` / `top-hgq` / `top-mc` / `grok-build` / `local-mlx` / `magpie-gemini` 九个 provider，无残留 `provider: magpie*` 引用，`subagent-model-selection-settings` 的 `magpie-gemini/antigravity/gemini-3.8-flash` 仍合法。注意：再用 `magpie dsh <model>` 或 magpie 面板改 dsh 模型，这几个 provider 会被重新写回。
- 复写机制（15:47 复现）：magpie 的 dsh 适配器会持续重写它自己管理的键——`agent-default-model`（固定回 `magpie-gemini/antigravity/gemini-3.8-flash`）与 `magpie` / `magpie-responses` / `magpie-anthropic` 三个 provider。`~/Library/Logs/magpie/app.log` 记录 `wrote dsh's route again in /Users/zjy/.dsh/profiles/web/cordis.patch.yml` 共六次（15:18:30、15:26:00、15:27:30、15:28:00、15:36:30、15:49:30），每次都在配置被手工改动后数秒到数分钟出现——检测到漂移即回写。`stash.json` 里保存了它接管前的原值：`dsh.connect.was={"effort":"","model":"antigravity/gemini-3.8-flash"}`、`dsh:.../web/cordis.patch.yml:agent-default-model`（原块）、`dsh:/Users/zjy/.dsh/.credentials.yaml:MAGPIE_GATEWAY_KEY`。它只重写自己的键，我们加的 `top-zjy-oai` 和 `magpie-gemini/top-zjy/deepseek-v4.1-flash-1017` 在复写后都存活。结论：只要 magpie 与 dsh 保持连接，UI 里删那三块、改默认模型都会被覆盖回 gemini；彻底摆脱只能 `magpie dsh default`（断开并按 stash 恢复），之后再把默认指回 ds4.1。**处置结果**：15:54:12 执行 `magpie dsh default`，输出 `disconnected from magpie, back to what it had before`；三块 provider 全部消失、patch 从 26,674 缩到 12,172 字节；`agent-default-model` 被恢复成 `top-zjy-oai/deepseek-v4.1-flash-1017`（说明 magpie 把 14:51 那次 UI 里选 OpenAI 对照的记录当成了"当前状态"），随后手工改回 `magpie-gemini/top-zjy/deepseek-v4.1-flash-1017`，`dump-config` exit 0。断开后观察 150 秒：文件 mtime 未变、provider 未回写、日志无新的 `wrote dsh's route again`（连接期间它还写过 15:51:30、15:52:30 两次）。magpie 断开前顺手给 `magpie-local` 里的 ds4.1 条目补了 `reasoningEfforts: {off: null, low, medium, high}`，保留。

<a id="d1109-02"></a>

## 2026-11-09 · magpie-local 协议切到 openai-responses

- 用户在设置页把「API 协议」改成 OpenAI Responses 时报 `llm-pi-ai: provider "magpie-gemini" sets compat "supportsStore", but no model on the route speaks a protocol that takes it; it exists on openai-completions`。根因是 `catalog.ts` 的 `COMPLETIONS_COMPAT_GATE` / `RESPONSES_COMPAT_GATE` 按协议校验 compat 字段：`supportsStore`、`maxTokensField`（以及 `thinkingFormat`、`supportsUsageInStreaming` 等）只属于 openai-completions；`supportsDeveloperRole` 两个协议都接受。改法：`api: openai-responses` + compat 只留 `supportsDeveloperRole: false`，删掉 `supportsStore` 与 `maxTokensField`。网关侧已验证 `POST /v1/responses` 返回 400（路由存在，非 404）。`maxTokens` 在 responses 走 `max_output_tokens`（pi-ai 默认 `supportsMaxOutputTokens: true`），32768 仍生效。另发现设置页 16:10:50 保存时用旧快照把 `agent-default-model` 写回 `top-zjy-oai`，已改回 `magpie-gemini/top-zjy/deepseek-v4.1-flash-1017`；`dump-config` exit 0。
- 对照通道已开（本机配置，非仓库代码）：`~/.dsh/profiles/web/cordis.patch.yml` 新增并行 provider `top-zjy-oai`（`api: openai-completions`、`baseURL: http://a1.tstech.top/v1`、`thinkingFormat: deepseek`、`maxTokens: 32768`、模型名 `ds-v4.1-flash-top-oai`），`top-zjy` 原样保留；`dsh --profile web --dump-config` 通过。headless 单发探针因该 profile 无 credentials 服务报 `MISSING_CREDENTIAL`（`TOP_ZJY_API_KEY` 未在进程环境），非配置错误；web Host 已有凭据，刷新页面在模型选择器即可选到。探针文件 `.scratch/dsh-oai-probe.patch.yml`。
