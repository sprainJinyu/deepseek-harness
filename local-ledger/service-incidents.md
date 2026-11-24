# 服务与会话故障

[返回本机 dsh 台账](../LOCAL_LEDGER.md)

以下为本机台账记录。日期、命令、结论与验证状态保留记录当时的语境。
<a id="nov20-a2ui-reload-collision"></a>

## 2026-11-20 a2ui 卡片渲染失败：客户端重载撞自定义元素

- 现象：装完 archify 后下一张卡片直接报 `Surface "archify_install" 渲染失败 Custom element tag name collision for "a2ui-react-card"`；会话、安装、落盘均正常，只有卡片挂。
- 根因：客户端模块 URL 带 `?rev=`，rev 是 `mtimeMs/ctimeMs/size` 的哈希（`packages/client/modules/src/index.ts` 的 `artifactRevision`）。装插件让 bundle 集合变化 → 页面用新 URL 又 import 了一份 `dsh-genui-a2ui`；旧实例已把 `a2ui-react-card` 定义进 `customElements`，新实例构造器不同 → 插件守卫 `else if (t !== e.element) throw` 抛错。属同一插件的新旧两份实例相撞，不是两个插件冲突。
- 处置：0.1.0 → 0.2.1；把 `lib/client.runtime.js` 里该分支的 `throw Error(...)` 改成 `console.warn(...)`（同名已存在则复用旧元素），`node --check` 通过；再 toggle 一次该 bundle 触发重发布，rev 因 size/mtime 变化而更新，服务端重新读盘，不再返回旧 bundle。
- 复现补丁（升级后用，幂等）：
  `python3 -c "import os;p='~/.dsh/profiles/web/node_modules/dsh-genui-a2ui/lib/client.runtime.js'.replace('~',os.path.expanduser('~'));s=open(p).read();s=s.replace('else if(t!==e.element)throw Error(`','else if(t!==e.element)console.warn(`');open(p,'w').write(s)"`
- 待核：浏览器侧注册表本地观测不到，需刷新后确认卡片恢复；`plugin_manager` 下次升级会覆盖这条 local patch，上游 0.2.1 仍保留同一守卫。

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

<a id="nov16-session-7277320f"></a>

## 2026-11-16 · 会话 7277320f「总是有一个报错」根因

- 三次整轮中止（18:37 / 19:27 / 21:55，turn 30/36/40）全部是 `investigation_update` 的参数 JSON 语法错误，pi-ai 适配器在 `done` 时抛 `MALFORMED_RESPONSE` 直接打死整轮、无重试。证据：`assistant/attempt` 的 tool-call 分片重拼后与报错原文逐字一致（例如分片直接是 `, "operations": [{"attention`，缺 `"item": {`），排除解析丢帧/拼接 bug，是模型自己写坏了嵌套。诱因三条：①该工具 `operations.items` 只声明 `{type:'object',additionalProperties:true}`，形状全靠描述文字（`/Users/zjy/Developer/agent/dsh/plugins/investigation-workbench/host.js:32`）；②单次参数 1.8–2.7 KB 中文嵌套，且模型习惯 item 在前、op 在后；③失败时上下文已到 466K / 613K / 690K tokens（1M 窗口、压缩未触发）。21 次调用失败 3 次（约 14%），重试即成功、工具未执行、无脏写。建议：收紧 items 为 oneOf+required、每次只写 1–2 个 operation、先压缩或换新会话。另 2 次 `UNKNOWN_TOOL`（16:53 `a2ui_render`、19:01 `investigation_update`）是注册表瞬时空窗，重试自愈。
  - ↺ 2026-11-17 代码侧兜底已落地：插件 0.5.1 把 `operations` 收紧为四条 `oneOf` 分支并在描述/系统注入里加硬约束；验证范围与未闭环项见 [investigation.md#d1117-01](investigation.md#d1117-01)。pi-ai 侧「参数语法错直接终止整轮」本身未改。

<a id="oct29-fee2c9c0-review"></a>

## 2026-10-29 · fee2c9c0 完整会话复盘

  - 核对至seq796：60分05秒、106模型步骤、118工具调用；关键偏差是把报错当库内事实、实际定义带128前缀仍沿删索引绕过、工具返回字段／SQL错误误读、已读IDEA优先及test包含编译规则仍走重复Maven验证。新查库短规则已在seq361的system/message出现，说明后续绕行不能全部归于旧上下文。未接管原任务、未重启主力或回滚业务提交；完整证据与针对性建议见dev-playbook/ops/07-架构与知识/案例复盘/2026-10-29-DSH数据库归属不明仍试查.md#全程补查不直接的步骤及交付问题。

## 历史明细（已归档）

早期阶段原文按月份下沉到 L2，检索入口：[2026-09](archive/2026-09/timeline.md)、[2026-10](archive/2026-10/timeline.md)。
