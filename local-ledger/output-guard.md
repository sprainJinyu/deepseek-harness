# 模型输出保护

[返回本机 dsh 台账](../LOCAL_LEDGER.md)

## 2026-11-09 · 会话 41ddc023 思考拉长/重复的根因

- 对象：`~/.dsh/sessions/--Users-zjy-Developer-personal-dev-playbook-agents-test-troubleshooting--/session-41ddc023-d676-43e4-bc99-b348ebb7ef5c`（3.05 MB 原始事件、777 KB zstd）。turn 3/4/10/11 四次 `OUTPUT_REPETITION`；输出保护命中位置 8,832 / 162,944 / 261,504 / 42,496 字符，耗时 15s / 6min / 5.5min / 72s。
- 直接现象：退化内容全部是**闭合标签**留在 reasoning 通道——`</parameter>`（turn 4 出现 6,474 次）、`</invoke>`（3,520 次）、`</result>`、`</function_calls>`，以及 DeepSeek 原生思考终止符 `<｜end▁of▁thinking｜>`（turn 10 出现 77 次）。turn 10 第一个终止符出现在全文 99% 位置，即先正常思考 258 K 字符、5.5 分钟，最后卡在终止符上；turn 4 则在 1% 处就开始吐工具调用 XML。判断：top-zjy（`api: anthropic-messages`）没有把模型原生终止符/工具调用标记转成协议事件，模型反复重发终止符直到保护截断。
- 共性：本机输出保护 11 条告警全部是 `top-zjy` + `deepseek-v4.1-flash-1017`，跨 6 个会话，非本会话内容特有。
- 会话膨胀：assistant/message 1.51 MB（其中历史 reasoning 203,185 字符），失败 attempt 894 KB（475,759 字符 reasoning），tool/result 362 KB。失败 attempt 是 log-only、不进入模型历史，但完整写入会话文件；且没有 usage，用量统计只记到 91 K output tokens，真实输出至少多出十几万 token。
- 上下文放大：72/72 个 reasoning replay block 的 `thinkingSignature` 为空；pi-ai 在 `allowEmptySignature: false` 下把 thinking 降级成 `{type:'text'}` 回放（`anthropic-messages.js` convertMessages），历史思考以普通文本进入每次请求。末轮上下文约 189 K tokens，按字符估算思考约占 1/3。
- 刹车缺失：模型配置 `contextWindow: 1000000`、未配 `maxTokens`；pi-ai 按 `DEFAULT_MAX_TOKENS = 128000` 发 `max_tokens`；压缩阈值 0.8×1M = 800 K，本次最高 189 K，压缩永不触发。
- 建议：①给该模型加 `maxTokens: 32768`（成功步骤最大输出仅 6,312 tokens）；②敏感任务换 glm-5.2 / deepseek-v4-pro-0813 / 官方 llm-deepseek；③output-guard 降阈值（`minRepeats` 50→8、`minChars` 1000→300）并加原生终止符规则与单块思考硬上限；④评估 `compat.allowEmptySignature: true`，或用 `llm/stream` 插件在调用前剥离历史 reasoning block；⑤`OUTPUT_REPETITION` 后不要用同一模型原样重试（本次 3→4、10→11 连续踩两次）。
- 待核实：网关真实 contextWindow 是否真是 1M；网关是否接受空签名 thinking block。分析脚本在 `~/Developer/agent/.scratch/analyze_session.py`、`analyze3.py`、`analyze4.py`，事件快照 `session_events.json`。
- 2026-11-09 追加（改用 openai-completions 的评估）：网关是 **new-api**（响应头 `X-New-Api-Version: v1.0.0-rc.24`、`X-Oneapi-Request-Id`），`/v1/chat/completions` 与 `/v1/messages` 未带 token 均返回 401（路由存在）。OpenAI 兼容是其原生协议，Anthropic 是转换层。改用 OpenAI 协议可解决：工具调用 XML 被塞进 thinking、空签名 thinking 降级成 text 回放、没有思考开关；pi-ai 的 openai-completions 按 `reasoning_content` 解析并按该字段回放，`thinkingFormat: deepseek` 可发 `thinking: {type: 'disabled'}`。**但不能指望它单独消除循环**：turn 10 的 `<｜end▁of▁thinking｜>。` 连发 77 次，说明这条请求下上游没把该 token 当停止符；换协议不改变服务端停止条件。**不过「上游坏了」的结论已被桌面端反证推翻**（见下条），OpenAI 通道的价值是排除 dsh 侧的三个放大器，而不是指望它治上游。对照方案（未实施）：新增并行 provider `top-zjy-oai`，`baseURL: http://a1.tstech.top/v1`、`api: openai-completions`、`compat: {supportsStore: false, supportsDeveloperRole: false, maxTokensField: max_tokens, thinkingFormat: deepseek}`、`maxTokens: 32768`；保持 `top-zjy` 不动，用短会话观察 `reasoning_content` 里是否仍出现原生终止符/工具标签、`finish_reason` 是否正常。

## 2026-11-09 · 桌面端反证：同模型同网关正常，问题指向 dsh 侧

- 反证：Magpie 路由日志 `~/.config/magpie/routing/2026-11-09.jsonl` 记录本机 Claude Desktop 会话 `f2188f6f-8f08-4776-86a0-75f499f12039` 走 `top-zjy/deepseek-v4.1-flash-1017`、Anthropic 协议、`effort: high`、`reasoningHidden: true`。该会话 **258 次调用全部 HTTP 200**，单次 prompt 最大 **237,169 tokens**（70 次超过 100 K），单次输出最大 **7,262 tokens**。transcript 230 条 assistant 消息含 89 个 thinking block、162 个 tool_use；**90 个 thinking block 的 signature 全部为空**。结论：空签名、200 K 级上下文、Anthropic 转换层都不是问题来源；同条件下模型能正常收尾，桌面端也从没触发过输出保护。dsh 侧一定还有别的变量。
- 请求形态差异（已核到代码）：`top-zjy` 模型没配 `reasoning`/`reasoningEfforts`，`resolveModelReasoning` 落到 `reasoning: false`，pi-ai `anthropic-messages` 的 `buildParams` 因此**完全不发 `thinking` 字段**（只在 `model.reasoning && options.thinkingEnabled` 时才发）；同时 `max_tokens = options.maxTokens ?? model.maxTokens`，模型没配 `maxTokens` → 发 **128000**。桌面端 Claude Code 会带 `thinking` 预算、`max_tokens` 也远小于 128 K。即 dsh 把「是否思考、思考多长」整个交给网关的转换层去猜，而转换层恰恰是产生终止符残留的地方。
- dsh 侧放大器（按可疑度排序）：①不发 `thinking` 指令，思考开关与长度由 new-api 转换层臆测；②`max_tokens: 128000` 让循环可以写满 12.8 万 token 才被截断（桌面端单次输出最大仅 7,262 tokens）；③空签名 thinking 被降级为 `{type:'text'}` 回放，思考以普通文本进入后续每一轮（约占末轮 189 K 上下文的 1/3）；④自建 system prompt（personaPrefix/Suffix）与整套工具 schema；⑤`contextWindow: 1000000` + 0.8 压缩阈值，189 K 时压缩永不触发。
- 已排除「dsh 把坏内容喂回去」：会话里 `</parameter>`（4,404 次）、`</invoke>`、`</result>`、`<｜end▁of▁thinking｜>` 只出现在 log-only 的 `assistant/attempt`，`assistant/message` 历史里一次都没有；循环是在单次生成内自发形成，不是历史回放教出来的。
- 因此修复优先级改为「先加 dsh 侧刹车，再谈协议」：给 `top-zjy` 模型补 `maxTokens: 32768`（成功步骤最大输出仅 6,312 tokens）；评估 `compat.allowEmptySignature: true` 或调用前剥离历史 reasoning；output-guard 阈值收紧（`minRepeats` 50→8、`minChars` 1000→300）并加原生终止符规则；`OUTPUT_REPETITION` 后不要同模型原样重试（本次 3→4、10→11 连续踩两次）。
- 对照通道：`~/.dsh/profiles/web/cordis.patch.yml` 的 `top-zjy-oai`（`openai-completions` → `http://a1.tstech.top/v1`，`thinkingFormat: deepseek`，`maxTokens: 32768`，模型 `ds-v4.1-flash-top-oai`）。实验设计：同一任务分别在 `ds-v4.1-flash-top` / `ds-v4.1-flash-top-oai` 下跑短会话，比较 `reasoning_content` 是否仍出现原生终止符或工具 XML、`finish_reason`、以及首字到结束的耗时；若 OpenAI 通道正常而 Anthropic 通道异常，则锁定 pi-ai 的 anthropic-messages 适配层；若两边同样循环，则锁定 gateway 转换层或模型本身。

## 2026-11-07 · 命中提示外观优化

- 根据用户截图将铺满容器的多行告警改成与输入框同宽、居中的紧凑卡片；采用弱边框、盾牌图标、简短状态与处理结果。主操作「继续任务／停止生成」保留在首行，恢复说明、误判反馈、检测设置收进可展开「详情」，关闭改为带可访问标签的图标。
- 宽度直接复用 `--dsh-composer-card-max-width` 与 `--dsh-composer-side-clearance`；窄容器按 container query 换行，深浅色跟随主题，键盘焦点、aria-expanded 与 reduced-motion 支持保留。
- 仅改 client.js 和文档，未改检测、保护模式、异常隔离或恢复接口。既有 jsdom 回归已更新并通过，实际浏览器验证深色宽屏、浅色 390px 容器及详情展开收起。预览使用合成记录，没有修改真实告警的 dismissed 状态或调用模型；截图 `.scratch/output-guard-preview/compact-preview.png`。客户端资源由 Host 直接服务，刷新 DSH 页面加载新版，无需重启。

## 2026-11-07 · 会话 d0f0c7dc 复查：两次异常均早于安装

- 用户指定 `session-d0f0c7dc-7ae4-4233-a1b1-7b86429822f1`；会话存储位于 `~/.dsh/sessions/--Users-zjy-Developer-agent--/`。两次 max-tokens：第 3 回合第 6 步 00:19:21–00:30:41（reasoning 236,861 字符），第 6 回合第 3 步 01:01:07–01:14:07（reasoning 444,086 字符），均 top-zjy/deepseek-v4.1-flash-1017、上游输出 128,000 tokens。该会话最新持久化回合结束于 01:14:07。
- 两次均早于本聊天约 01:23 的 output-guard 安装热加载及 01:25 配置核验；属于修复前事件，不能据此判定已部署保护失效。观察模式本身仅提示、不自动停止；本次只读复查未切换模式、修改会话或重启。
- 用当前 RepetitionDetector 对持久化流增量回放：第一次在约 6,912 字符命中 invoke 标签重复；第二次在约 3,968 字符命中 function_results 标签重复。该结果证明规则可识别这两条记录，不等同于当时已在线拦截。检查时默认状态文件 `~/.dsh/output-guard/state.json` 不存在，与尚无命中或模式保存记录相符，不作为未加载证据。
- 探针 `.scratch/inspect-d0f0c7dc.ts`，证据 `.scratch/session-d0f0c7dc-evidence.json`，时间线 `.scratch/session-d0f0c7dc-digest.txt`。

## 2026-11-07 · v0.1.0 已热加载，默认观察

- 源码：`/Users/zjy/Developer/agent/dsh/plugins/output-guard`。独立本机插件，通过 `llm/stream` 扩展处理带 sessionId、无辅助 purpose 的对话流；未修改仓库 packages、会话格式或原故障会话。使用与配置以[插件 README](../../../agent/dsh/plugins/output-guard/README.md)为准。
- 默认观察：思考/正文内短片段连续重复至少 50 次、至少 1000 字符命中；工具参数与纯空白排除。仅出现 DSML 等标记不命中。最近 8192 字符的窗口、最多 128 字符周期、每 128 字符扫描，阈值可配置。默认不取消、不改模型输入，观察中已经完成的异常回复不会追溯隔离。
- 可选拦截及手动停止：关闭上游迭代器，pi-ai adapter 的 consumer.abort 停止网络流；返回 OUTPUT_REPETITION，loop 将已接收输出保存为 log-only assistant/attempt。异常内容与尚未执行的工具调用不进入下一次模型历史，早先已执行工具及结果保留。停止前通常没有最终 usage，界面明确显示未知。未新增自动重试；用户可先通过现有模型选择器切换模型，再人工继续。
- 用户反馈：标题旁「输出保护」入口与全局模式面板；输入框上方持久命中提示，说明观察/已停止、历史处理及可能误判；查看短样本、次数、位置、时间、规则，支持误判记录、收起、停止隔离及人工恢复。恢复只对最新被拦截的 idle 回合开放，后续新回合会使旧按钮失效，恢复请求预占防重复提交。
- 状态：`~/.dsh/output-guard/state.json`（0700 目录、0600 文件，最多 200 条）。HTTP 复用 Connection.requestRejection 的认证和 Host/Origin 栅栏，未经认证实测 401。检测器异常放行原流并显示 health/console 诊断。无跨机器上报误判数据。
- 安装：`dsh plugin --profile web add link:/Users/zjy/Developer/agent/dsh/plugins/output-guard`；profile package.json 的 dependency 与 bundles 均已登记，bundle 恰好一次。现有 HMR 已加载，无服务重启。桌面原生 AX 已实测「模型输出保护」面板、模式=观察、50次/1000字符阈值及恢复说明；未通过真实模型请求诱发异常。
- 验证：插件 Node 17 项测试通过；真实 AgentLoop + 原故障回放 2 项通过；jsdom 客户端按钮 1 项通过，共 20 项。正常历史回放（原事件截至 seq5668）仅异常 seq5641 命中，首次命中在 13,312 字符，原回复长 353,936 字符。集成测试验证早先工具执行恰好一次、异常 attempt 保留、异常内容及未执行调用不进入派生历史，继续后不重放工具；1 份 keyless snapshot 固定错误终态。客户端测试覆盖警告、误判反馈、依据面板、模式保存与关闭。
- 集成探针与快照：`.scratch/output-guard.integration.spec.ts`、`.scratch/output-guard.ui.spec.ts`、`.scratch/output-guard.vitest.config.ts`、`.scratch/__snapshots__/output-guard.integration.spec.ts.snap`。命令：`mise exec node@24 -- pnpm exec vitest run --config .scratch/output-guard.vitest.config.ts`。插件常规回归命令见 README；仅本机 JS 插件，未触发仓库构建。
