# 服务与会话故障

[返回本机 dsh 台账](../LOCAL_LEDGER.md)

以下为本机台账记录。日期、命令、结论与验证状态保留记录当时的语境。

<a id="nov08-threadflow-client-boot"></a>

## 2026-11-08 Threadflow 客户端启动失败

- 用户截图为 Harness 的 Failed to load plugins，失败条目 `@local/threadflow`。14:04 更新的 `~/Developer/agent/dsh/plugins/threadflow/client.js` 在 apply 第 52 行执行 `api = ctx`，但同一函数后面才 `let api = null`；完整模块激活复现 `ReferenceError: Cannot access 'api' before initialization`。既有组件测试截取函数片段，未执行完整 factory/apply，不能覆盖此启动缺陷。
- 修复：apply 开始时直接 `const api = ctx`，删除后置声明；同时把文件末尾引用不存在的 `state`、`setDetailThread`、`act` 的裸导航监听移入 Board effect，使用当前 data/selected 生命周期，并提供工单定位属性及短暂高亮。关闭意图仅打开既有确认界面，不直接触发业务关闭。Host/index.js 及其他 Agent 的业务实现保持不动。
- 验证：新增 `tests/client-boot.test.js` 的 3 项完整启动／桌面卸载／导航回归，先在修复前复现失败，再修复通过；Threadflow 全部 155 项 Node 测试通过，日志 `~/Developer/agent/.scratch/threadflow-tests-20261108.log`，node --check 通过。认证 HTTP 检查确认 live bundle 已服务修复后的代码。
- 桌面实测：原生 App 原先停在失败页，经 Cmd+R 恢复 DSH 主界面，点击「线程看板」正常显示 5 条线程／1 条待人工。只刷新客户端，未重启服务、采集任务、批准工单或修改业务状态。修改前备份 `~/Developer/agent/.scratch/threadflow-client-before-boot-fix-20261108.js`。

<a id="nov07-session-26adace7"></a>

## 2026-11-07 思考字段工具标记泄露与重复生成

- 会话 `session-26adace7-ef3b-4de0-b942-849df61ce605`，第 57 回合第 3 步（00:27:31–00:39:02），`top-zjy/deepseek-v4.1-flash-1017`，pi-ai `anthropic-messages`。seq5641 仅含 reasoning，353,936 字符；上游 usage 报 outputTokens=128,000、stopReason=length，随后 seq5643 turn/end=max-tokens。
- 异常演化：正常思考之后，从字符偏移 3208 出现 DSML calls/invoke/parameter 文本；随后混入 begin-of-sentence、普通 invoke/parameter/antml 结束标签；`</parameter>` 共出现 24,275 次。模型在 reasoning 中模拟工具调用，未产生可执行 tool-call。
- 36,532 个 reasoning 流增量拼接后与落盘正文逐字相同。前一条工具结果 seq5638 是正常 Markdown 文档摘录。此前可见 message/content 中没有同一 `</parameter>` 字面量。SDK thinking_delta 与 DSH adapter 均按增量转发，无生成这些标签的逻辑；强证据指向上游返回内容异常，而非前端重复显示或 shell 异常回显。
- 根因边界：可以确认工具协议样式文本进入思考字段后发生重复退化；不能据此断言转发服务解析器损坏。DeepSeek 官方 DeepInfer 文档明确区分 DSML 特殊 token 与普通 token 拼出的相同字面量；后者可以合法保留为普通文本。模型退化、转发层模板/解析问题仍需原始 SSE 与上游请求日志区分；本次未保存到事发原始 HTTP/SSE，未做昂贵的大上下文重放。
- 证据摘要 `.scratch/session-26adace7-evidence.json`，探针 `.scratch/inspect-26adace7.ts`，摘要 `.scratch/session-26adace7-digest.txt`。未改会话、模型配置或运行代码，未重启服务。
- 官方参考：https://github.com/deepseek-ai/DeepInfer/blob/main/doc/inference_deployment_qa.md （DeepSeek Recipe / Output parsing）。

<a id="sep24-session-diagnostics"></a>

## 2026-09-24 会话排查与后续问题


1. **长对话概率性"思考/操作步骤泄露 + 对话终止"**（09-24 用户报告）：主嫌疑 #3021（assembler delta 分类）+ #6532/#7123（stop 判定）。**09-24 本地全量实证（5008 条 assistant/message，5 个 workspace 全部会话）**：持久化层**零** reasoning 错合并（DUP-MERGE）、**零** reasoning-only 静默终止、**零** tool-call 后工具被跳过即 turn/end；仅 2 个会话 tool/result>tool/call（方向相反，拼接/继承噪声）。→ 泄露/终止**不落盘**，候选：① provider 侧提前 stop 且末条为旁白体（dsh 按合法 stop 接受，#6532）；② 仅实时流/渲染层伪影（但 `assistant-stream.ts` 分桶只合并同类型同 index 相邻记录、`assembler.ts` 分类正确，代码层未见串道）；③ 事发会话不在本机 ~/.dsh。**探针可复用**：`.scratch/scan-log.ts`（泄露/reasoning-only）、`.scratch/scan2.ts`（工具跳过/计数失衡），跑法 `mise exec node@22 -- ./node_modules/.bin/tsx .scratch/scan-log.ts`；日志为多帧 zstd，须用 `scanZstdFrames`+`decompressZstdFrame`（帧={start,end}），事件 schema 为 `o.data.message.content[]`。**下一步需一个具体事发会话/截图**做文本比对定位。→ **09-24 已定论（用户确认"发继续即恢复且最终成功"）**：非客户端/存储 bug；= **模型侧提前 stop + dsh 接受侧缺陷**（#6532/#7123 同族：空/旁白体回复被判合法 stop，empty-response guard 不触发）。本地量化：319 回合命中"末条旁白体无 tool-call → turn/end → 下条用户输入为继续"签名 **1 例（≈0.3%）**；"泄露感"= 被截断回合的末条本就是模型的过程旁白。**决策=A**：记录在案 + 上游 #6532/#7123 回帖补证据（含 319/1 量化与"继续即恢复"行为特征）；不做本地守卫（误判风险）。探针 `.scratch/scan3.ts` 可复用。**09-24 已执行 A**：上游回帖已发并验证在帖——#6532（guard 不触发 + 319/1 量化 + "继续即恢复"行为特征 + 守卫按"实质答案"判定建议）、#7123（同族接受侧缺陷、旁白体变体 1/319、reasoning-only 本地 0 例）。
**09-24 最终定论（上游 PerryLink 回帖 + 本地核实）**：本事件 = **SSE 流截断（无 `[DONE]`）→ `parseSse` 抛 `STREAM_CLOSED`（sse.ts:20-23 契约："truncated response — the model call cannot be trusted"）→ 该 attempt 不提交 assistant message（llm-retry 测试 transport-recovery.spec.ts:178/195 锁定）→ turn/end 带该 code 且**不自动重试**（`DEFAULT_RETRYABLE_CODES` 无 STREAM_CLOSED，retry-policy.ts:18-24）**。由此全部观测自洽：实时看到流式块（含思考/步骤旁白）→ 回合终止 → 持久化日志该回合无 assistant message（故全量扫描"干净"）→ 手动"继续"= 手动重发，即恢复。**配置旋钮**（如需自动重试）：provider 路由 `config.retryPolicy.retryableCodes` 加入 `STREAM_CLOSED`（docs/config-catalog.md:1201；本机 cordis.yml/settings.yaml 当前未设，走默认）。**决策：保持默认不加**——本机会话 tool-heavy，截断 attempt 可能已产生部分工具调用，自动重发=一次完整大上下文请求且无法排除重复副作用；0.3% 频率下手动"继续"成本更低。
**09-24 载入历史复发定论**：两个长会话在写时桌面窗口仍卡"载入历史"。对照实验：同一时刻同一 2.0MB 在写会话（三端会话打通），Chrome 新 client **2.1s 载入 89 行**；host 事件循环正常（index avg 3ms / CPU 4.5% / yield=10 在跑）。→ host 与 bundle 均正常；桌面窗口卡死=**WKWebView 页面状态恢复**把重启前的卡住页面（openState=loading）原样 reinstated，未重新 boot。**解法=该窗口 ⌘R（或新窗口）**；ceiling 修复保证新 boot 页面 ≤30s 自愈。探针/计时法：tbrowse 搜索框定位会话→点击→轮询"载入历史…"消失与 `[data-chat-flow]` 行数。
2. 载入历史卡顿：fix 1/2 待守护重启后复测（idle watcher 会自动重启并写 `/tmp/dsh_idle_restart_marker`）。
3. `dsh-root` 缺 `lib/types/{index,invariant,startup}.js` 的根因（全量 host tsdown 被挡）。
4. dock 分支两条 WIP 测试类型错误（[构建已知坑 b](runtime-and-build.md#build)）是否要修。

<a id="sep24-session-fixes"></a>

## 2026-09-24（fix #6978 / #7527 出产物）
- 目标：只重出 `session-persistence-jsonl`（host 面）与 `session-controller`（client 面）两个包。
- 失败路径（勿再走）：
  1. `pnpm run build:lib:host`（= `tsc -b tsconfig.host.json && tsdown`）→ 被 [构建已知坑 b](runtime-and-build.md#build) 两条 WIP 测试类型错误挡死（分支切换使增量失效后才会暴露；增量未失效时曾"侥幸"通过）。
  2. 直接 `tsdown --env.DSH_BUILD_FACE host` → `[@deepseek-ai/dsh-root] Cannot find entry: lib/types/{index,invariant,startup}.js`（[会话排查第 3 项](#sep24-session-diagnostics) 未决）。
- 成功路径（**以后照抄**）：
  1. `mise exec node@22 -- ./node_modules/typescript/bin/tsc -b tsconfig.host.json --noCheck`（发射全部 lib/types，绕过 WIP 测试错误）
  2. 包级出 bundle：`mise exec node@22 -- pnpm --filter @deepseek-ai/dsh-session-persistence-jsonl exec tsdown --env.DSH_BUILD_FACE host`
  3. client 面：`mise exec node@22 -- ./node_modules/.bin/tsdown --env.DSH_BUILD_FACE client`（本次成功；若报 dsh-root 同类错误则改包级）
  4. 验证：`grep -o "ZSTD_DECODE_YIELD_INTERVAL_MS = [0-9]*" packages/session/session-persistence-jsonl/lib/index.js` 应为 10；`grep -o "OPEN_CEILING_MS = .*" packages/api/session-controller/lib/client.js` 应存在
- 生效方式：host 侧需重启守护（`launchctl kickstart -k gui/$(id -u)/com.deepseek.dsh-web`）；**dsh 在工作中禁止重启**，用 `/tmp/dsh_idle_watcher.sh`（空闲判据：3 分钟无 journal 写入 且 无外部 ESTABLISHED 连接）自动择机重启，结果写 `/tmp/dsh_idle_restart_marker`、心跳写 `/tmp/dsh_watcher_heart.log`。
- 纠错记录：tsdown 配置为 `clean:false`，**不会**清 lib；曾误判"tsdown 清空 lib/types"，实际缺失源于 dsh-root 入口问题（[会话排查第 3 项](#sep24-session-diagnostics)）。

<a id="sep24-web-boot"></a>

## 2026-09-24 事故：web boot "Failed to load plugins / 35 entries did not activate"
- 现象：桌面/网页全白或报插件加载失败，所有插件 pending 等 `locale` 等服务；manifest entries 从 60 掉到 54。
- 根因（**构建顺序不一致**，我引入）：client 包的 node 入口 `lib/index.js` 与 `lib/client.js` 由**包级 tsdown 从 `lib/types/`（tsc 产物）打包**。当天先跑了 tsdown client（11:28，吃了 master 时代旧 types，含 `.volatile()` 调用），后跑 `tsc -b tsconfig.client.json --noCheck --force`（11:34，重发射 dock 一致 types）→ bundle 与 types 错位；同时 `tsc -b host --noCheck` 重编了 vendor schemastery（dock 版**无** `.volatile` API）→ 9 个包 node 入口 import 抛 `….volatile is not a function` → host 装配时剔除 → 依赖它们服务的插件全部 pending。
- 诊断捷径（**以后照抄**）：`node --input-type=module -e "await import('<pkg>/lib/index.js')"` 直接试 import 缺失包的 node 入口，报错即真凶；manifest 与 workspace `dsh.client` 包做差集定位缺失集。
- 修复：`tsc -b tsconfig.client.json --noCheck --force` → **再** `tsdown --env.DSH_BUILD_FACE client` → 重启守护 → entries 60、boot 恢复。
- **构建铁律（补充[构建配方](runtime-and-build.md#build)）**：任何 face 的构建必须**先 tsc 发射、后 tsdown 打包**，同一次完成；若怀疑产物错位，加 `--force` 全量重发射后再打包；构建后用 import 探针验证关键包 node 入口可加载。
- 另：曾手工补 18 个 workspace 符号链接（root 与 apps/cli 的 node_modules/@deepseek-ai/ 下 9 包）——事后证明**非**本事故根因，但保留无害；若再遇"包发现不到"先跑 import 探针而非补链。

<a id="oct26-hang"></a>

## 2026-10-26（后台无响应，采样后重启恢复）
- PID 89396 自 10-24 17:20 运行近 47 小时，CPU 87.2%，RSS 约 3.7 GiB，sample physical footprint 5.3G；3080 仍监听但本机 HTTP 10 秒无字节响应。
- 重启前核查：最近 3 分钟无 session.v3.jsonl.zstd 写入，进程无外部 ESTABLISHED 连接，仅本机前端连接。
- 采样保存于 `/Users/zjy/Developer/agent/.scratch/dsh-hang-20261026/process-sample.txt`：主线程样本均停留在 fs stat rejection 后的微任务执行，含 AsyncGenerator / Proxy 调用；与历史 OOM 栈相似，但尚不能定位具体 JS 源码或断言内存泄漏。
- 执行 launchctl kickstart -k 后 PID 25599；CPU 回落 0.4%，RSS 约 242 MiB。无认证 HTTP 401 耗时 4ms；现有 token 认证 303、带 cookie 页面 200，HTML boot manifest 存在。后台恢复；桌面如保留旧卡住状态需 Cmd+R。
- 健康检查盲点：当天 08:10 仍报告 0 项问题，现有静态日志/依赖检查不足以检测事件循环卡死，应后续补带超时的 HTTP 活性检查。

<a id="oct26-followup"></a>

## 2026-10-26 补查：受影响会话与活动检查更正
- 当前会话格式已为 `session.v4.jsonl.zstd`；此前只匹配 v3 的空闲检查范围不完整。补扫今日 v4 事件：重启前最后事件为 16:22:46，仍早于诊断/重启超过 3 分钟，但以后必须兼容 v4，不能沿用 v3 文件名。
- 「知识图谱一键拓展流程」`session-fd1524b4-2ec0-4348-aae7-da1863f675a8`：16:22:40 第 5 回合第 106 步结束为 interrupted；此前 grep 已正常退出，正在收尾更新 B07 交付文档。
- 「省钱季卡会员权益改图」`session-ee78eaec-914f-46ac-b167-c3009c02e45c`：16:22:46 第 1 回合第 3 步结束为 interrupted；此前两份案例 read 与 read_image 均已返回。重启后 16:31:16 有用户“继续”与 turn/start。
- 「知识图谱创建接口设计」16:21:55 已 completed；相关两个部署/复验子会话分别于 16:17:42 / 16:20:03 completed。
- 可以识别中断会话，但没有证据将主线程异常归因到其中某一个；interrupted 事件本身不说明中断来源，原生采样亦不含 session ID。

<a id="nov05-session-750358"></a>

## 2026-11-05 会话 750358 模型请求连续 400（仅诊断）
- 会话 `session-750358c2-811f-4aad-8187-f2c36b9f0d1d`（查找灵动岛开源工具，general-agent 工作区）：14:17:58 第 1 回合第 9 步首次失败；14:21:26 用户“继续”及 14:21:52 切换 deepseek-v4-pro-0813 后“继续处理”再次失败。此前模型是 top-zjy/qwen3.8-flash，切换后仍用 top-zjy。
- 三次均为 `INVALID_REQUEST`、HTTP 400、`bad_response_status_code`；失败 attempt 没有文本输出且 usage 全零。响应仅包含转发服务通用错误，未给具体上游校验原因。请求 ID 分别为 `202611050617568586641538268d9d6HvoWwXnZ`、`202611050621248303923358268d9d6Jo1yKCkh`、`202611050621507493523268268d9d6XWAAprjv`。
- 首次失败前 seq80 assistant 内容顺序为 reasoning → tool-call → 字面量 `\n</think>\n\n` → tool-call；两次工具调用均返回，完整历史的 14 个 tool-call 均有对应结果。此异常消息随后被保留，是历史消息兼容性问题的候选，尚未通过请求对照或上游日志证实，不能断言文本交错或结束标记一定违反协议。
- 更早 web_fetch 因 github.com 解析到非公网 IP 被拒绝，随后 curl 正常返回，时间及调用层级与最终 400 不同。诊断时本地 3080 未认证请求返回 401，用时约 3ms，未见本次服务无响应证据。
- 建议恢复原任务时用新会话携带已查证摘要；根因验证需上述 request ID 对应的转发服务上游错误，或对失败请求做最小变量对照。此次未修改会话、模型配置或运行代码，未重启服务；解压探针与原始事件位于仓库 `.scratch/dsh-session-750358/`。

### 同日继续诊断：输入内容审核已复现并定位到 seq84
- 更正前述主要嫌疑：最小请求中，两个 tool_use 之间放普通文本或字面量 `</think>` 均返回 200；完整历史删除该结束标记或最后一段 reasoning 仍返回 400，故结束标记不是本次已验证的触发条件。
- 使用本机 DSH `toPiContext` 与已安装 pi-ai 的消息构造逻辑重建首个失败前的历史，发送到同一个 top-zjy `/v1/messages`；为控制开销，对照统一采用非流式及 `max_tokens=32`，并未原样重放所有运行时参数，故是历史内容的变量对照。完整历史得到明确错误 `Input text data may contain inappropriate content.`，截掉最后一步返回 200。
- 定位：只替换 seq84（第 8 步第一个 bash 的返回）为简短完成提示即 200；只替换 seq88 仍 400。保留 sysdata 搜索部分、移除 seq84 中 `=== 灵动岛 + 系统监控 类 ===` 之后的宽泛 GitHub 搜索结果，Qwen 与 DeepSeek 均返回 200；DeepSeek 保留完整历史时同样返回内容审核 400。32 token 成功响应到达生成并以 max_tokens 结束，用于验证请求接纳，不代表完成原任务。
- 触发内容来源：该次 GitHub API 用单关键词“灵动岛”搜索、按 stars 排序，结果混入不相关的政治宣传仓库及描述；原样打印进工具结果后进入持久历史。可确认 seq84 的第二段搜索结果是本次对照中的触发区，尚未逐条定位具体仓库或词语，也不能确定审核由转发商还是其上游模型平台执行。
- 因果链：宽泛外部检索 → 无关内容进入 seq84 工具结果 → 后续模型输入内容审核拒绝 → 历史保留导致“继续”复发；同源换模型也复现。无需重启服务或清空所有会话。恢复可用新会话携带相关已核实摘要，原会话保留作证据；检索侧应先限定名称／描述／主题并只展开相关候选，错误展示侧应保留上游具体原因。
- 本次共 14 个小输出对照请求，未执行模型返回的任何工具调用，未改原会话及运行配置。脚本与响应为 `.scratch/dsh-session-750358/{probe,replay,isolate,confirm}*`。


<a id="nov08-remote-login-validation"></a>
### 2026-11-08 Remote 登录提示误导

- 本机 `ds-harness-remote@0.6.3` 已安装；只读 status 显示 Host `authorized=false`、`online=false`、`ACCOUNT_AUTH_REQUIRED`。公开 OAuth providers 正常返回，当前版本与插件报告的 latest 均为 0.6.3。
- 用户截图账户框填写用户名；向 `https://dsh.r2049.cn/api/v1/auth/login` 提交该 email 字段且不提交密码的校验探针，HTTP 422 / INVALID_MESSAGE，details.fields 明确返回 `body.email: Value error, 邮箱格式不正确`。未使用或读取用户密码，未发起实际账号认证。
- 客户端 connectionErrorMessage 将全部 INVALID_MESSAGE 映射为“Server 返回了无效的控制消息。”，掩盖输入校验问题。截图这次的输入错误已明确；未捕获原点击完整响应，不能据此排除改用邮箱后的其他授权问题。建议使用注册邮箱或扫码，之后核对 Host 授权上线。
- 审阅安装脚本但未执行：Mac 已有插件，无需重复 sudo 安装；sudo 可能选到 root HOME/profile，不能用于修复当前账户输入。此次未改插件、凭据或服务状态。


<a id="nov09-remote-go-upgrade"></a>
### 2026-11-09 Remote 0.6.4 升级与 DSH Go 手机安装准备

- 用户最初要求卸载Remote后安装DSH Go，解释手机端与Mac插件为配套关系后，用户明确选择保留升级Remote并扫码配对。已执行 dsh plugin --profile web add -w ds-harness-remote@0.6.4。
- 检查发现Remote不在profile启用清单、control路由405；按保留升级授权，在package.json的dsh.profile.bundles恢复单条ds-harness-remote（无重复），默认server为dsh.r2049.cn。原package备份位于agent/.scratch/web-profile-package-before-remote-enable-20261109.json。
- 启用期间Node日志出现result.second断言，launchd自动恢复；新进程启动完成前HTTP服务已监听但最新launch token尚未输出，旧token返回401。启动完成后当前token登录成功。未手工kickstart，未新建或发送会话。断言的具体原因未单独定位。
- 当前control/status报告currentVersion=0.6.4、Host online=true、authorized=true；原生桌面刷新可正常显示会话及Remote弹窗，0台客户端。手机安装／最终配对尚未完成，不可写成已连接。
- 官方DSH Go v1.0.14 arm64 APK校验SHA256为0a2e2496db46ce4956eaaa313a80edfa226846b040bac2bbfc56cb3081381c84。曾下载Mac校验，用户指出应手机直接下载；已说明该步骤多余并清理Mac APK。手机须用户自行安装，选远程主机；待用户安装完成再生成短期配对码。未生成新的配对、未确认设备。
