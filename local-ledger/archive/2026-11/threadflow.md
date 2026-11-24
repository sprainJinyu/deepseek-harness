# 2026-11 归档 · Threadflow legacy 早期迭代（v0.1 – 0.3.x）

[返回本机 dsh 台账](../../../LOCAL_LEDGER.md)

> L2 归档层：`@local/threadflow`（legacy，0.3.0）被 `@local/threadflow-v2` 取代后的原文流水，日期与验证状态保持原貌。
> 当前状态与 V2 明细见 [threadflow.md](../../threadflow.md)。

<a id="d1109-01"></a>

### 2026-11-09 · Threadflow 异常与恢复最小闭环 + 机械-合并凭据预检（build=0.3.17-exception，179

- ①新增 `exception.js`（`thread.exceptions[]`/`exceptionId`/`block`/`closureOf`/`recoveryNote`），E1 回合结束未提交→`no-decision`/`no-report`、E2 派发投递失败按错误分类→`model-unavailable`/`session-failed`、E3 工具无回执→`step-timeout`+`operation=unknown`；去重键 station+subjectId+attemptId+kind，异常写时间线并冻结线程（I6–I10）。②工单新增 `aborted`（无产出）与 `failed`（有结论失败）分离，`failed` 落 `block.code='work-failed'`；重试只由人发起、新建 attempt、带恢复说明、不覆盖已定稿事实；新增 `resolve_operation`（编码/机械步共用，executed 按完成交回、不重跑命令）、`back_to_review`、`rebuild_session`。③机械步操作三态 started/finished/unknown，unknown 阻塞完成并需人裁决。④派发前预检：缺 DevOps 凭据（`DEVOPS_TOKEN` 或 devops-branch config.json）时机械-合并工单置 aborted + `block.code='need-info'`，不产生任何 git 副作用；工具内同检查为第二道防线，避免「已 push 但发不出 MR」。⑤看板：异常卡按 `block.actions` 渲染、aborted 状态、未知操作裁决按钮、归档只放 `closure.normal`；新增 6 条 UI 用例 + 5 条后端用例。⑥生效：经插件管理器 `include:threadflow` 关/开后 3080 返回 build=0.3.17-exception，state 含 `closure`；浏览器刷新看板生效。未重启主力 Host、未触发业务工单、未提交 git（非仓库）。文档回写：总体规格 §6.2 步骤 0、§9.1、附录 D、变更记录；README 进度与测试数。备份 `/tmp/threadflow-code-backup-20261109`、`/tmp/threadflow-doc-backup`。

<a id="d1109-02"></a>

### 2026-11-09 · Threadflow 人工答复双重缺陷（选项点了没反应、只能选提供选项）修复，源码 `/Users/zjy/Develo

- 根因同源——0.3.11 起 `question.options` 已是 `{label,effect}` 对象，`engine.feedback` 仍用 `options.includes(text)` 与字符串比对，于是点选项和输入自由文本都会抛 `'Select an offered option'`。新增 `options.js`（`optionLabel/optionLabels/matchOption/pickOption`），engine 与 worker 统一按标签匹配；评估员问题不再强制选选项（自由文本原样记录，`thread.feedback` 日志加 `custom` 标记），仅 `repair-same` 这类由选项驱动流转的问题保留约束并给出中文可选列表；客户端抽出 `QuestionCard`，选项改为「填入输入框＋高亮」而非一键提交，输入框恒可编辑，提交失败保留内容并在卡片内就近显示错误；工单卡选项同步回填输入框。验证：新增 options 3 项、client 4 项测试，全量 179 项 Node 通过；用线上 state 的临时副本实测真实问题（cancel-publish-hotfix-release-step）按标签与自由文本均可答复（revision 8→9、question 清空、status→pending）；运行中 Host 已加载新 engine（安全探针返回中文新错误、rev 8/事件 41 均未变）；3080 serve 的 `@local/threadflow/client.js` rev=06b080fb21c0 已含新代码，浏览器刷新即生效。未重启 Host、未替用户答复真实问题；worker.js 的工单级选项匹配改进需下次插件重载生效。另注：10:21–10:24 期间 `index.js`/`worker.js`/`pipeline-capabilities.js` 出现非本会话的「派发前预检」改动，本轮未触碰，运行中 Host 亦未加载。

<a id="d1106-01"></a>

### 2026-11-06 · Threadflow 看板信息分级与原位交互重构（build=0.3.1-in-place）

- ①左栏紧迫度排序与归档沉降：按 `waiting`（待人工）> `executing`（执行中）> `ready/evaluating` > `closed`（已结案）动态排序；已结束线程不再用 320px 大卡片，自动压制为 36px 极简单行并收入底部折叠归档箱，默认快速过滤激活“活跃中”，开屏降噪 90%。②工单原位答复与审批：彻底砍掉中间多余的全局答复大表单；测试工单缺参数直接在工单卡片内就地输入提交，编码范围审批直接在卡片内提供 `[批准此精确范围]` 大按键一键放行，答复精准送回原工单；评估员提问仅在无工单时在顶部简短展示；主动补充线索收归右上角 `[+ 补充线索]` 折叠触发器。132 项 Node 测试全通（新增 2 项前端单测）。详见[线程看板全盘信息流转与展示分级设计方案](../../../../wiki-note/dsh-superagent/方案设计/线程看板全盘信息流转与展示分级设计方案.md)。

<a id="d1106-02"></a>

### 2026-11-06 · Threadflow 常态双栏工作台与编码后机械步骤实现

- ①常态双栏工作台：看板默认进入左右分栏模式，左侧常态展示线程全景大盘并自动高亮活跃线程，右侧直接常态展示当前线程的工单执行专区（横向流水线步进轴、工单独立卡片平铺网格与四行回写结果），左侧点击任意卡片无遮罩即刻切换，顶部支持一键切回 7 列看板。②编码后机械步骤（方案第 7 步）：编码工单 verify 通过后评估提交 `decision:'pipeline'`，按序拆分 `机械-合并`（devops-branch 提交推送合并）、`机械-部署`（test-devops 部署测试环境）和 `机械-验收`（只读查原问题），由 `workers.kick` 串行接力自动派发；未全部完成前 `done` 门禁硬拦截；新增 `pipeline-capabilities.js` 与 `threadflow_pipeline` 受限网关工具。121 项 Node 测试全通，代码语法校验绿。

<a id="d1106-03"></a>

### 2026-11-06 · Threadflow 编码 hold 调度修复

- 每次 dispatch 按 codingReady 清除两种旧能力 hold，其他 hold 保留；启动恢复清除旧 hold 时暂停相关待执行线程，避免更新即启动业务。100 项 Node 测试通过，插件重新启用 applied。取消发布线程 1ac3d468 的原编码工单 1123ef1c 已无 hold、仍 pending，无 activeAttempt；由用户在看板恢复触发，未代为执行业务。

<a id="d1106-04"></a>

### 2026-11-06 · Threadflow 实现审查修复（build=0.2.5-review-fix）

- 新增 `coding-state.js`（提案摘要、审批卡绑定、编码操作预占）。P1-1 审批准改为 `coding-scope:<id>:<digest>` 绑定不可变提案，过期拒绝；P1-2 编码完成加 `validateCompletion` 门禁（已批准范围+成功验证回执+scopeId+当前哈希一致），`replace` 清除旧回执，`codingOperation` 持久化 started/finished/unknown 预占阻止未知操作完成；P2-5 `secure()` 预设切换时清除旧 restrict 重挂编码工具；P2-7 `verify` 同步 reserve 消除并行窗口，`replace` 用 release() 代替裸 busy.delete。109 项 Node 测试通过，插件重装 applied。未触发业务工单，取消发布线程仍等待用户看板恢复。待讨论项：P1-4 反馈投递时机、P2-6 跨工单证据引用方式、README 文案、生产预设与图片证据能力。详见[实现审查](../../../../wiki-note/dsh-superagent/方案设计/实现审查-2026-11-06.md)。

<a id="d1106-05"></a>

### 2026-11-06 · Threadflow 信息门禁与反馈投递（build=0.2.6-gate-feedback）

- ①3.1 信息门禁：测试排障工单 submit 时宿主硬校验 project/branch/deploymentEnv（featureEnv 可选），缺任一字段自动转 ask，不拆单；PERSONA 同步要求模型先从线程信息提取这些字段。②P1-4 反馈投递：工单 running 时收到反馈，直接 followup 到 worker 会话，消息标注"不视为新授权"，Worker 自行判断在不在范围内，超范围交还 returned 触发重新评估。③图片附件：`engine.read` 显式返回 `attachments`（URL 列表），授权中提示"线索包含图片附件时结合图片内容判断"。④第 7 步编码后机械步骤方案已出（[编码后机械步骤实现方案](../../../../wiki-note/dsh-superagent/方案设计/编码后机械步骤实现方案.md)），待 Gemini 实现。112 项 Node 测试通过，插件重装 applied，build=0.2.6-gate-feedback 已验证。未触发业务工单。

<a id="d1106-06"></a>

### 2026-11-06 · Threadflow 编码后机械步骤实现（build=0.3.0-pipeline，package v0.3.0）

- 新增 `pipeline-capabilities.js`（双 runner 架构）。①`threadflow_pipeline` 工具（合并步骤）：在编码 checkout 上 git fetch+rebase → git add scope.files+commit → push → 调 devops_branch.py merge 发起 MR；rebase 冲突返回 conflictFiles 不 throw；push 被拒返回 pushRejected；commit message 格式校验 `fix(模块): 描述——细节`。②`threadflow_deploy` 工具（部署步骤）：调 test_devops.py task create（dry-run→正式）→ task run（dry-run→正式），4 步执行，--confirm-id 等于 task-id。③engine.js 新增 `decision:'pipeline'`：校验编码工单 completed，创建机械-合并/机械-部署/机械-验收三步工单，pipelineData 含 project/sourceBranch/targetBranch/message/codingFiles/codingRoot；done 门禁阻止未完成机械步骤时结束。④worker.js 新增 PIPELINE_MERGE/DEPLOY 预设和工具映射，验收复用 WORKER_PRESET。⑤cordis.patch.yml 新增两个预设 persona。合并统一用 MR 方式，人工在看板确认后恢复。130 项 Node 测试通过，插件重装 applied，build=0.3.0-pipeline 已验证。未触发业务工单。详见[编码后机械步骤实现方案](../../../../wiki-note/dsh-superagent/方案设计/编码后机械步骤实现方案.md)。

<a id="d1106-07"></a>

### 2026-11-06 · Threadflow 按流程设计只读审查

- 98 项 Node 与 18 项 Python 测试通过；另以纯内存状态复现审批文本/真实范围不绑定、编码未经验证可完成、repair hold 阻塞派发、普通反馈未投递原工单。还发现原会话预设切换、跨单证据读取及验证预占缺口。未改插件、未重启、未运行真实业务。详见[实现审查](../../../../wiki-note/dsh-superagent/方案设计/实现审查-2026-11-06.md)。

<a id="d1106-08"></a>

### 2026-11-06 · Threadflow 编码 worker 预设 build=0.2.4 安装

- 核对工程、分支和完整路径，看板批准精确范围后才改文件并做 IDEA 编译或已有测试，再四行回写。既有唯一标识编码工单 52aa8902 已接续执行，会话 9781ed87；分析工单保持完成，未新开单，主会话未改 member-ai-center。文件适配器不是强 OS 沙箱。

### 2026-09

| 日期 | 位置 | 内容 | 上游关联 | 状态 |
|---|---|---|---|---|
| 09-22 | commit `f7d4c26ee0`（dock 分支） | ModelSelect：组件内 mousedown 引起的 null 失焦不关菜单（`downInsideRef`）+ 2 条回归测试 | #6997 #7442 #7302 #7002 | 已提交、已验证（桌面+Chrome） |
| 09-22 | commit `9fc1678c25`（dock 分支） | frontend-static：index/HTML 响应 `cache-control: no-store` | （独立缺陷，上游未见同款报告） | 已提交、已验证 header |
| 09-22 | 分支 `fix/webkit-blur-index-cache`（已推 origin） | 上述两 commit 的 cherry-pick（`8fa1446b2e`/`a0f0eab97f`），基于 upstream 0.1.7-alpha.1 | 供上游 PR | **PR 未建**（见 [PR 排障记录](../../../local-ledger/runtime-and-build.md#diagnostics)）；worktree 内 21/21 测试绿 |
| 09-22 | #6997 回帖 | 中文回帖：复现证据+根因+方案+回归测试+分支引用 | comment `#discussioncomment-18552786` | 已发布 |
| 09-24 | **未提交** `packages/session/session-persistence-jsonl/src/index.ts` | `ZSTD_DECODE_YIELD_INTERVAL_MS` 500→10 | #6978（社区基准：最大阻塞 ~700ms→~170ms） | 已进 lib，**待守护重启生效**（idle watcher） |
| 09-24 | **未提交** `packages/api/session-controller/src/client/sessions/session.ts` | `doOpen` 加 30s 天花板自愈 resync + finally 无条件 markDirty | #7527（generation 变化时 openState 永久 loading） | 已进 client lib，**待重启生效** |

> 提交约定：commit message 末尾 `Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>`

<a id="d1105-01"></a>

### 2026-11-05 · Threadflow 评估会话创建与配置只读核对

- Host 经 `engine.kick → dispatch → driver.ensure → agents.create/resume → agent.followup` 唤醒，一线程复用一个独立 session；创建/冷恢复显式读取 `agentDefaultModel.currentSelection()`，已有内存 Agent 直接复用，不从触发主会话继承模型。当前 3080 API 返回默认 `openai-codex / gpt-6.1-sol / medium`、build `0.1.0-review1`，两条线程 waiting；这仅证明当前默认配置，不证明已有会话实际模型。preset 的 complete persona、关闭 runtime context，配合 tools.restrict 和 Host guard 仅放行 read/submit；本轮未新起模型、未改插件或运行配置。证据：`/Users/zjy/Developer/agent/dsh/plugins/threadflow/index.js`、`engine.js`、`cordis.patch.yml`。

<a id="d1106-09"></a>

### 2026-11-06 · Threadflow v0.2.1 测试工单独立执行与四行回写

- 既有 Ai-center 工单 99d14a71 保持原单、执行会话 c5c938d9 保持原会话，实际查询后 completed，线程 6a51a14b 自动复核 closed。50 项 Node 回归通过，原 Python 18 项有效验证复用；已核对日志聚合 21 个 logger×特征环境分组及20个小时分组均合计166条。修复旧 Grok 401 笼统报错、错误 /dev/null 凭据覆盖、缺少已登记日志目标、任务问题被追问覆盖，以及调度泵重入丢唤醒问题。未改业务代码/配置、未部署、周期关闭。新增执行卡片 Client 注册活跃，但当前用户在其他设置页面，未打断其操作做截图。详见[插件验收说明](</Users/zjy/Developer/agent/dsh/plugins/threadflow/README.md>)。

<a id="d1105-02"></a>

### 2026-11-05 · Threadflow v0.1 线程看板插件安装到 web profile

- 真实 HTZSZX-457 已经采集、唤醒评估并回写待人工；重复采集 duplicate=true。修复 TB 重定向 `/bug/section/all/task/…` 的来源身份匹配，以及 Client 文案需显式 locale.register 的遗漏；刷新后原生 DSH 中文看板、卡片、详情和人工答复入口已读 AX/截图确认。浅色、英文切换及管理器图标渲染仍未现场验收，未代用户答复真实问题，不宣称已完成真实业务的答复后拆单。

<a id="d1106-10"></a>

### 2026-11-06 · Threadflow 看板明细无法收起修复

- 根因是 `Card` 点击只会 `setSelected(thread.id)`（再点同卡值不变、Detail 常驻展开），且 Detail 头部无关闭入口。改为点击已选卡片 toggle 取消选中，Detail 标题行新增「收起」按钮（`onClose: () => setSelected(null)`）；client.js 内联 en/zh 词典与 locale/*.json 同步补 `collapse`／`collapseHelp`。`node --check` 通过、插件回归 50/50 绿。生效核对：插件经 `~/.dsh/profiles/web/node_modules/@local/threadflow` 软链由 Host 从磁盘实时 serve，组合行 rev 已更新为 fc5e26e7b42b、旧/伪造 rev 返回 404，serve 的 bundle 内三处修改齐全；未动 host 端 index.js 与主力进程，浏览器刷新看板页即加载新 client（bundle 头为 immutable 一年，但按 rev 分 key，刷新拿到新 rev URL）。界面交互效果待用户现场刷新确认。
- 2026-11-06（Threadflow 续）· 按用户建议把明细从内联展开改为居中浮框：新增 `Overlay`（position:fixed 遮罩 + `role=dialog` + 内部滚动，`.tf-detail` 在浮层内 max-height 限高），收起途径=点遮罩（mousedown 且 target===currentTarget 才关，避免面板内选择文字拖出误关）、Esc（焦点在 INPUT/TEXTAREA/SELECT 时不触发）、「收起」按钮；已选卡片 toggle 保留为兜底（threadMissing 空态时仍可取消）。移除 Detail 的 scrollIntoView。`collapseHelp` 文案改为提示点外部/Esc。50 项回归绿、`node --check` 绿；serve 实测索引行 rev 随内容每次重算（单插件行 fce1ffa0f640，伪造旧 rev 404），bundle 含 Overlay/closeDetail/tf-overlay 全套；README 同名小节已更新。待用户刷新页面现场验收浮框视觉。
- 2026-11-06（Threadflow 再续）· 按用户反馈继续改 UI：①删除旧内联占位框（selectThread/threadMissing 不再渲染，effect 自动清失效选中）；②同列 ≥2 卡默认折叠成牌堆（`.tf-deck` 伪元素露层 + 右上张数角标，顶卡可点直弹浮框，Card onClick 加 stopPropagation），点牌堆或列头数字按钮（`aria-expanded`）展开为 `.tf-fan` 横向卡排，收起走列头；③左右滑动评估：触控板/触摸原生 overflow-x+snap；鼠标纵滚轮因 React 17+ wheel passive 无法 preventDefault，改 `Fan` 组件 ref 上挂非 passive 监听换算 scrollLeft，且边缘不吞事件保留链式滚动；鼠标单键拖拽与点击难区分，按用户"太难就 pass"暂缓。词典补 deckExpand/deckCollapse（内联+JSON 双份）。注意：本轮首次 CSS/en 词典两处 edit 块格式错误未执行，已按锚点重放并用 grep 标记复审齐全。`node --check` 绿、回归 50/50 绿；serve 实测新 rev=b3cc12941734 bundle 含 tf-deck/Fan/deckExpand。视觉效果待用户刷新验收。

<a id="d1106-11"></a>

### 2026-11-06 · Threadflow 参考用户叠图示例再次调整

- 去除底部两条伪元素与角标，改为主卡后方最多两张真实标题预览错位旋转露边（不可交互、aria-hidden），右侧独立「› 展开 N」按钮；展开后列头显示「收起卡片」，主卡继续直接打开详情。列最小宽度统一 300px，为主卡与侧边按钮留空间；同步中英文词典并修正此前 JSON 的旧 collapseHelp 文案。语法检查及现有 50 项 Node 回归通过；这些测试不覆盖视觉，尚未浏览器现场验收。本轮未改 Host 或重启服务。

<a id="d1106-12"></a>

### 2026-11-06 · Threadflow 用户现场发现 hover 透视与切卡缺失

- 显式覆盖 `.tf-card:hover:not(:disabled)` 保持 base 实色底，仅用边框阴影反馈；Deck 新增上一张/下一张循环切换及当前位置计数，按 id 保存当前卡。主卡单击延迟350ms打开详情、双击取消计时并展开卡组；切卡卸载清计时，键盘激活即时打开。新增 tests/client-deck.test.js 4项（单双击互斥、键盘/卸载、左右切换/重排、hover样式契约）均通过及语法通过，未重复运行未变的后端50项。调用复盘工具确认此前语法/后端测试不能证明UI视觉。当前桌面停留会话界面，未刷新/操作看板做现场验收；不宣称已验证悬停截图。

<a id="d1106-13"></a>

### 2026-11-06 · Threadflow 卡片固定尺寸

- 用户反馈切卡时卡面忽大忽小。`.tf-card` 改固定 320px 高 + 六行定轨 grid（标题3行/状态/问题4行/来源2行/工单/时间），`-webkit-line-clamp` 截断长文本，溢出 hidden，问题/来源行无条件占位；去掉 deck 的 min-height:220px 残留。完整内容仍在浮框详情查看。补第5项交互测试（固定高度+行夹契约）。语法绿、全量 55 项测试绿；serve 实测新 rev=f55d5eff4597 bundle 含全部改动。视觉效果待用户刷新确认。

<a id="d1106-14"></a>

### 2026-11-06 · Threadflow 切卡动画

- 点「下一张」旧卡向左滑出并淡出消融（旋转-4deg，ease-in .24s），新卡从右侧滑入（ease-out .24s）；「上一张」反向。实现为 Deck 内 transition 状态+旧卡 ghost 残影（absolute 覆盖、pointer-events:none、aria-hidden），260ms 定时清除；支持 `prefers-reduced-motion` 直接关动画。CSS 因前卡外包 `.tf-deck-anim` 同步调整选择器（ghost 也保阴影）。测试台 hooks 升级为多槽位（per-render 重置），新增2项测试（出/入场方向与 ghost 生命周期、keyframes 与减弱动效契约）；全量 57 项绿、语法绿；serve 新 rev=ebe09f633dc2 含全部改动。动画观感待用户刷新确认。

<a id="d1106-15"></a>

### 2026-11-06 · Threadflow 切卡方向反转

- 用户反馈箭头方向与动效感官相反。确认是内容流惯例（轮播：next=内容左移）与直接操纵直觉（箭头=把当前卡往该方向拨开）的模型差异；牌堆视觉下采用后者。改为点「›」旧卡向右拨开离场（tf-out-right）、「‹」向左（tf-out-left），新卡不再横穿，统一从牌堆原位前移浮现（tf-in-forward：translateY(8px)+scale(.96)→归位，.22s ease-out），消除两卡相向穿越。测试断言同步反转（out-right/out-left + in-forward），57 项绿、语法绿；serve 实测 bundle 含 tf-in-forward、旧 tf-in-right/left 已清零。方向感待用户刷新确认。

<a id="d1107-01"></a>

### 2026-11-07 · Threadflow 待人工通知 P0

- `~/Developer/agent/dsh/plugins/threadflow/client.js` 的 `apply(ctx)` 新增桌面壳 attention watcher——每 10s 轮询 `/threadflow/api`，识别线程/工单 `waiting`，调用 `window.dshDesktop.attention.notify('approval')`（Dock 角标 `•` + `requestUserAttention(.criticalRequest)` 持续跳动）；新增待人工且窗口不在前台立即提醒，用户正看板则延迟到失焦/页面隐藏，60s 去重，集合清空自动 `clear`；无桌面桥（浏览器访问）时静默跳过。仅改 client.js，Host 未重启，浏览器刷新看板页生效。验证：`node --check` 绿、130 项 Node 回归全绿、3080 实际 serve 的 bundle 含 `threadflow: human attention`（rev 随内容重算）。备份 `report/attention-hub/evidence/client.js.before-p0`；后续通知中枢集大成方案见 `~/Developer/agent/report/attention-hub/03-集大成方案.md`。

<a id="d1107-02"></a>

### 2026-11-07 · Threadflow P0 调度与门禁（build=0.3.1-p0，134 项测试绿）

- ①派发改为**依赖感知并行**——新增 `ticket.dependsOn`，独立工单最多 3 张并行（`MAX_PARALLEL`），有依赖的必须等前置到终态；评估拆单可填 `dependsOn`（本次提交内 1-based 序号），机械步骤自动串成 合并→部署→验收 链。②`turnEnded` 补“还有工单在跑就等整批交还”守卫，修掉并行后一张交还就提前复核的越权。③完成门禁改为结构化 `fix`（none/applied/proposed-only），删除“未执行任何修复|未改代码|修复建议”正则；`work_report` 增 `fix` 参数。④未知 hold 不再静默跳过，转 failed+线程 error；recover 增加 I2（waiting⟺question，工单级兼容线程级 question）与 I5（hold 白名单）自愈。⑤文档：方案设计 README 改为文档地图+进度；规格 §9.2 跨工单证据定稿方案 A（复制到 `inherited/<前单ID>/` + 哈希校验 + 写拒绝），并记录熔断/传输上限等默认值。插件重装 applied，未代为触发业务工单。

<a id="d1107-03"></a>

### 2026-11-07 · Threadflow 阶段骨架（build=0.3.2-stage，135 项测试绿）

- 宿主固定 分析(1)→编码(2)→机械/部署(3) 三阶段，`stageRank` 按预设推出：同阶段可并行（上限 MAX_PARALLEL=3），跨阶段必须等前一阶段全部终态；机械三步依赖链保持。评估的 `dependsOn` 只能收紧、不能抵消阶段约束。规格新增 §4.2.1 并改写 §4.2 派发规则。插件重装 applied。

<a id="d1107-04"></a>

### 2026-11-07 · Threadflow 时间线分层与证据继承（build=0.3.6-inherit，143 项测试绿）

- ①宿主写入时生成 `summary`/`ref`（新增 `timeline.js`，在 `Store.transaction` 提交前统一 `annotate`，覆盖全部写入点并自动补齐历史数据），下发时正文截 4000 字并标 `textTruncated`；`engine.read()` 给模型改「摘要+1200 字」省上下文。②新增单条详情接口 `GET /threadflow/api?threadId=&eventId=`（同源校验，跨站 403）与 `?full=1`，客户端在正文被裁剪时显示「查看全文」按需拉取。③证据继承按规格 §9.2 方案 A 落地：新增 `evidence-inherit.js`，派发前把前单点名证据复制到本单 `inherited/<前单ID>/`（0400 只读、目录 0500、1MiB 上限、越界路径跳过、记录 sha256），`work_evidence` 允许读 `inherited/`，读时校验哈希不一致报「继承证据已损坏」；编码修复工单自动 `inheritFrom` 来源工单。④修 `clip` 截断超长 1 字符缺陷。插件重装 applied，未触发业务工单。

<a id="d1107-05"></a>

### 2026-11-07 · Threadflow 图片证据链路（build=0.3.7-images，146 项测试绿）

- 新增 `image-evidence.js`——按文件头识别真实格式（png/jpeg/gif/webp，不信远端 Content-Type）、6MiB 上限、15s 超时，经 `ctx.attachment.saveImage()` 转成附件；`collectImageBlocks` 逐条返回成功块与失败原因。工单派发时以 image block 下发线程采集到的图片（`driver.imageBlocks`），下载失败在消息正文显式标注「有 N 张图片无法解读，不要假设已看到」，附件服务不可用时同样标注而非静默。测试 3 项（magic bytes 识别、成功转换、非图片/超限逐条报因）。插件重装 applied。

<a id="d1107-06"></a>

### 2026-11-07 · Threadflow 图片链路补全评估侧（build=0.3.8-images-eval，146 项测试绿）

- `engine.dispatch` 也接入 `driver.imageBlocks()`，评估会话收到的消息同样带图片块与失败标注；规格 §9.3 改写为已实现状态（按文件头判格式、6MiB、15s、失败显式标注「不要假设你已看到」）。评估侧与工单侧共用 `image-evidence.js`。

<a id="d1107-07"></a>

### 2026-11-07 · Threadflow 图片链路收尾

- 新增集成断言——派发消息同时含 image block 与「无法解读」标注（147 项测试绿，build=0.3.8-images-eval 已 applied）。目标「图片证据链路」判定完成：下载落盘→附件转块→评估/工单双侧下发→失败标注→测试→文档 §9.3→安装验证。

<a id="d1107-08"></a>

### 2026-11-07 · Threadflow 熔断预算（build=0.3.10-budget，150 项测试绿）

- 线程级 `autoRounds` 超 40 轮即停并置 error；工单回写 failed/returned 累加 `consecutiveFailures`，达 3 次停止自动重试；completed 清零。新增 3 项测试（轮次熔断、失败计数、成功清零）。审批卡片增加线程图片缩略图（最多 4 张，失败退化为链接）。插件重装 applied。

<a id="d1107-09"></a>

### 2026-11-07 · Threadflow 结构化选项（build=0.3.11-effects，152 项测试绿）

- question.options 升级为 {label,effect}；宿主按 effect 执行，不再比对中文文本。已覆盖 approve-scope / reject-scope / verification-retry / repair-mode / custom 五种；评估只能声明 custom。审批卡选项自带 proposalId+digest。旧 string[] 选项与旧 questionKey 文本路径保留兼容。新增测试：effect 授权写入 codingScope、旧选项仍作纯文本反馈。插件重装 applied。
