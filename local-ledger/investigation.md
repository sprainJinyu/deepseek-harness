# 调查工作台（@local/investigation-workbench）

[返回本机 dsh 台账](../LOCAL_LEDGER.md)

<a id="status"></a>

## 当前状态（2026-11-17）

- **源码**：`~/Developer/agent/dsh/plugins/investigation-workbench`，`package.json` 已是 **0.5.1**（0.5.1 = update 参数 schema 收紧，见 d1117-01）；台账正文只记到 0.4.0 + 0.5.1，0.5.0 尚无条目——**待补**。
- **形态**：`conversation.view` 注册「调查」页签（order 35）+ 标题栏「调查工作台 · 开启并整理」+ `sidebarRightTabs` 原生右侧页签 + 输入栏 A2UI 槽位覆盖出的「功能」折叠组；绑定会话、同源内嵌、冷会话恢复、next-turn 排队。
- **三工具**：`investigation_open / investigation_read / investigation_update`（update 需 `expectedVersion` + `requestId` 幂等）。

## 待办 / 未闭环

- 0.5.0 的改动没有进台账，下次升级前先补一条。
- 真实长调查场景（多轮人工答复 + 整理）没有完整验收记录。

## 关键坑

- `investigation_update` 参数 JSON 一旦语法错，pi-ai 适配器在 `done` 时抛 `MALFORMED_RESPONSE` 直接打死整轮且不重试——工具侧无兜底，只能靠 schema 少让模型写坏。0.5.1 已把 operation 形状写进 `oneOf`，见 [service-incidents.md](service-incidents.md#nov16-session-7277320f) 与 d1117-01。
- macOS 壳会把同源新窗口链接加载进主 WKWebView，展开后回不去对话；0.3.2 起改会话内模态浮层 + Esc（d1116-04）。

## 明细

<a id="d1117-01"></a>

## 2026-11-17 · 0.5.1 收紧 update 参数 schema（会话 7277320f 整轮中止的代码侧兜底）

- 动机：`operations.items` 原为 `{type:'object',additionalProperties:true}`，模型必须凭描述手写 1.8–2.7KB 嵌套 JSON，长上下文下漏写 `"item": {` 就让参数 JSON 语法错，pi-ai 抛 `MALFORMED_RESPONSE` 打死整轮。见 [根因](service-incidents.md#nov16-session-7277320f)。
- 改动（`host.js`）：新增 `sourceSchema / itemSchema / relationSchema / operationSchema` 常量，`operations.items` 改成四条 `oneOf` 分支（`put_item` / `put_relation` / `set_summary` / `resolve_review`），每支 `required` 含 `op` + 各自载荷且 `additionalProperties:false`；顶层 `source` 复用 `sourceSchema`。描述与 `systemPrompt` 注入同步加硬约束：op 写最前、`put_item` 字段整块放 `item`、单次 ≤3 个 operation。README、`skill/SKILL.md` 同批补一句。
- 版本：`package.json` 0.5.0 → 0.5.1。
- 验证：①`node --test tests/*.test.js` 24/24（新增 `update tool schema pins the operation wrapper shape`，断言四分支、`required` 与 `additionalProperties`）；②直接用现网网关（`magpie-gemini` → `/v1/responses`，`top-zjy/deepseek-v4.1-flash-1017`）对同一 tools schema 发请求：新旧 schema 均 200，四次探针调用参数全部合法且都带 `item` 包装，说明 `oneOf`+`const` 不会被上游拒绝；③插件管理器热重载 `include:investigation-workbench`（关→开），两次 `applied`、`warnings: []`，SQLite 5 份调查与 `session-7277320f` 绑定、backfill=done 均未受影响。
- 未闭环：运行中 Host 是否真的把新 schema 发给模型，只由「重载 applied + fiber active + 同一份 host.js」推定，没抓新一套 `request/header` 实证（工作台 HTTP 路由被 connection fence 拦成 401，命令行探不透）；下一次真实 update 成功后应补一条确认。schema 只是降低概率，pi-ai 侧仍无参数语法错的重试兜底。

<a id="d1116-01"></a>

## 2026-11-16 · 调查工作台 0.3.1

- 按用户截图，在 `conversation.view` 注册「调查」页签（order 35），与对话/轨迹/上下文/编队同排；按当前 sessionId 同源内嵌工作台，未开启时提供显式开启并整理。保留标题状态入口与 `/investigate`。客户端测试验证页签注册、会话切换目标与未绑定引导；本插件热重载 applied，无服务重启。原生桌面当前处于独立工作台窗口，本轮未在主会话窗口完成新页签视觉点击验收，用户需刷新主页面载入新客户端。

<a id="d1116-02"></a>

## 2026-11-16 · 调查工作台升级 0.3.0 并热加载

- 原生 `/investigate` 与标题栏“调查工作台 · 开启并整理”共用显式绑定和 next-turn 排队；支持冷会话恢复、防重复提交及可见回填状态。按需读取历史用户/助手文本（不含图片/原始工具回执/私有推理），记录 AI 声明的覆盖位置、范围和缺口。16/16 回归通过；真实合成旧会话先有一轮讨论再执行命令，零工具错误回填三条问题，重复按钮接口不再排队。源码仍在 `/Users/zjy/Developer/agent/dsh/plugins/investigation-workbench/`；无服务重启，原业务会话未代为启用。详见[调查工作台验收](/Users/zjy/Developer/agent/env_docs/04-ai-toolchain/investigation-workbench.md)。

<a id="d1116-03"></a>

## 2026-11-16 · 接入调查工作台 @local/investigation-workbench 0.2.1

- 本地源码 `/Users/zjy/Developer/agent/dsh/plugins/investigation-workbench/`，通过现用 web profile 的 pluginManager 安装并热加载，`include:investigation-workbench` 为 enabled/active，无服务重启。提供三工具、按绑定会话的动态摘要和维护方法、认证只读页面及会话头入口；默认库位于 `~/Developer/agent/dsh/runtime/investigation-workbench/workbench.sqlite`。真实合成两轮验证创建、并行问题、关注调整及新增问题，12/12 回归通过；客户端 manifest 已含插件，旧页面需刷新，标准会话外的预设未泛化验证。详见[安装使用记录](/Users/zjy/Developer/agent/env_docs/04-ai-toolchain/investigation-workbench.md)。原业务会话与生产未改动。

<a id="d1116-04"></a>

## 2026-11-16 · 调查工作台 0.3.2

- 修复 macOS 壳把同源新窗口链接加载到主 WKWebView、导致展开后无法回到对话的问题。标题栏改为带收起按钮及 Esc 的会话内模态浮层；调查页签支持收起/重开，独立页提供返回 DSH。只隐藏视图，保留绑定与调查。host.js 作为包入口，index.js 兼容旧引用，页面资产在激活时读取。插件管理器热重载 applied，未重启服务；18 项自动测试通过，桌面端浮层展开及 Esc 返回已验。

<a id="d1116-05"></a>

## 2026-11-16 · 调查工作台 0.3.3

- 接入 sidebarRightTabs / sidebarRight 原生右侧页签与工具引导，标题栏按钮默认右侧打开；原调查视图支持“在右侧打开”，使用页签会话作用域与原生关闭动作。19 项自动测试通过，插件热重载 applied。

  桌面验收补充：右侧调查页签真实打开，左侧对话保留；页内收起关闭对应页签并回到右侧开始，工具列表可见调查入口。

<a id="d1116-06"></a>

## 2026-11-16 · 调查工作台 0.3.4

- 整理状态与原始范围/缺口分层，整体认识按现有标签分组折叠，常见状态中文化；同源 iframe 跟随 DSH 实际主题 token 与样式变化，独立页有系统主题回退。保留原始证据及判断，不改写存储。22 项测试通过，插件热更新 applied，桌面确认深色配色、范围折叠和摘要分段生效。

<a id="d1116-07"></a>

## 2026-11-16 · 调查工作台 0.4.0

- 输入栏原 A2UI cell 通过原生 slot priority 覆盖为“功能”折叠组，复用 A2UI 原组件/inject，增加会话级调查开关。第一条消息前可启用，不发消息/不唤醒模型；关闭停止上下文注入并拒绝写入，保留绑定及历史，重新开启继续。旧绑定默认启用。SQLite 新增 session_settings；24 项测试通过，桌面确认双开关展示，合成会话 enabled false/true 200 且 ID/版本未变。仅插件热更新 applied，未修改 A2UI 源码或重启服务。
