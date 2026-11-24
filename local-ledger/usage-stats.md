# 用量统计插件

[返回本机 dsh 台账](../LOCAL_LEDGER.md)

以下为本机台账记录。日期、命令、结论与验证状态保留记录当时的语境。

<a id="initial"></a>

## 2026-11-03（统计插件 @local/usage-stats 落地：会话 token/成本/预算 + CPU 面板）
- **诉求**：基于真实会话数据的统计面板（总 token、会话数、估算成本与预算、时间线、各会话用量与成本、CPU 运行/占用）。
- **源码**：`/Users/zjy/Developer/personal/dev-playbook/agents/general-agent/dsh-plugins/usage-stats/`（link 装入 web profile，行 `usage-stats`；engine 只用 node: 内置，零 npm 依赖）。
- **数据 schema 事实（可复用，rc.5 核实）**：
  - v4 日志每条事件 `{type,seq,time(epoch ms),data}`; usage 计费记录在 `assistant/message.data.usage` = `{inputTokens(未缓存输入), outputTokens, totalTokens, cacheReadTokens, cacheWriteTokens?, reasoningTokens?}`，且有 `data.source{kind:'model',provider,model}` 可做模型归属；消息级样本覆盖同 step 流式尝试（token-meter 同语义，packages/llm/token-meter/README）。
  - v3 日志 usage 在 `assistant/attempt.data.stream[]` 的 `chunk.type==='usage'` 块（增量，取 stream 最后一个）；每次尝试独立计费（含重试）。
  - 会话目录无 usage 的旧会话/中断会话 → sessions 表显示 0，不虚构。
  - **node:zlib 有 zstd**：`zstdDecompressSync/CompressSync` 存在但**只解单个帧** → 会话文件是多帧拼接，须按 magic `28 B5 2F FD` 切帧逐解（顺带解决 torn 尾帧容错）。不是 `node:zstd`（Node 22.23.2 无此模块）。
- **成本口径**：DeepSeek 官方定价页（2026-11-03 tbrowse 核实，`api-docs.deepseek.com/zh-cn/quick_start/pricing`）CNY/1M：deepseek-v4-pro 命中 0.15/0.30、未命中 4.5/9.0、输出 13.5/27.0（闲/峰）；deepseek-flash 0.02/0.04、1/2、4/8；高峰=北京时间周一至五 9:00–12:00、14:00–18:00（法定节假日除外，holidays 可配）。旧名 v4-flash/v4.1-flash 官方按 flash 计。旧模型 reasoner/chat 按当年 CNY 价（4/1/16 与 2/0.5/8）。glm/其余第三方按 fallback=flash 闲时价估算并在 UI 标 ≈。cacheWrite 按未命中价。全部规则在 `cordis.patch.yml` config.prices，可改、经 hmr 热生效。
- **产品面**：Host=扫描（~/.dsh/sessions 全库 381 会话、按 (size,mtimeMs,ws,format) 增量）+ 缓存 `~/.dsh/plugin-data/usage-stats-cache.json` + webServer prefix `/usage-stats`（GET summary/cpu/stream SSE + POST refresh）+ 2s CPU 采样（进程/系统占用、load1、RSS、uptime、300 点环形）。Client=`sidebar.panellist id=usage order15` + `main key=usage`（KPI 卡/30-90 天堆叠柱时间线/模型归账/会话明细点行 openSession/CPU sparkline）。
- **实测数字（11-03）**：381 会话（367 含用量），总 3.92B tokens（含缓存读 3.76B），估算总成本 ¥1674.26、本月 ¥51.76/预算 ¥100；主模型 deepseek-v4-pro-0813 占 ¥1543（providers: top-xc/zjy/dhm/mc/hgq）。
- **踩坑（可复用）**：
  1. `install_bundle` 首次激活 `ReferenceError: handler is not defined` —— `ctx.webServer.register({kind:'prefix',path,handler})` 是**方法名 `handler`、值是 `handle`**，写短属性 `handler:` 时变量得叫 handler；改完用 `plugin_manager set_plugin include:<rowId> false→true` 两次切换即重读代码（HMR），无需重启守护。
  2. `process.cpuUsage(prev)` 传参返回的是**增量**，把增量再当基准喂回去 → 隔次冒出 3 万% 假值；正确做法永远取绝对快照 `process.cpuUsage()` 自己相减。
  3. `<dsHome>/storages/session_projcache/sessions/<id>.json` 的 `rows.tokenUsage.val.totals` 是**运行时投影聚合**（uncachedInput/output/cacheRead/cacheWrite），每会话 JSON 已含 token 汇总、modelSelection.lastUsed、identity.cwd、title 等——离线读取很方便，但**没有按天历史**，时间线必须解日志。
  4. tappi 单通道：`tappi text/eval` 在**另有并行 tappi 进程**驱动同一 CDP Chrome 时会挂死（本机同时有其它 DSH 会话在跑 sf-row 相关自动化）；验证 GUI 尽量用 `tbrowse -i`/`tappi elements` 一次取快照，避免长驻取文本。（另注意勿 pkill 泛杀 tappi —— 可能误伤并行会话。）
- **已知边界**：v4 日志不落 retry 尝试的 usage（同 token-meter 折叠口径）；首次冷扫描全库约需 20-30 秒（解码让出事件循环）；高峰期边界按整点近似（9-12/14-18）。

<a id="v0-1-1"></a>

## 2026-11-04（usage-stats 面板「加载不出来/闪一下就没了」修复 v0.1.1）
- **症状**：宿主端点/数据全好（summary 40ms、cpu 正常），但面板打开后一闪即空 —— 数据一到就崩、occupant 被卸载。
- **根因**：`ctx.locale.bind(NS)` 的 `t(key, params?)` 契约是 `params?: Record<string, unknown>`，实现 `name in params`（packages/client/locale/src/client/index.ts:459-474）。我在 3 处写了 **裸字符串** 第二参：`t('panel.scannedAt', String(...))` / `t('kpi.withData', String(...))` / `t('timeline.days', String(...))` → `'s' in '17:58:00'` 直接 **TypeError** → React 渲染抛错 → 面板整体卸载。
- **教训（可复用）**：客户端 `t()` 传参必须是**对象** `t('key', { s: '...' })`；收藏插件当年全部用 `t(unit).replace('{n}', v)` 手写替换，正是因为这个坑（当时没总结，这次反推源码才实锤）。宿主 `ctx.logger` 不落 web.log，客户端面板崩溃只能靠浏览器 console / CDP eval 取证。
- **修复**：0.1.1 —— ① 三处改传对象；② 面板外套 `UsageBoundary` 错误边界（渲染异常只显示占位文字，不再把 occupant 带走；console.error 落浏览器控制台）；③ PanelIcon 点击改为**仅 active 时收起**（展开交给宿主铁路按钮），消除自己与宿主按钮两次切换的「开了立刻关」竞态。
- **验证**：Chrome 新开标签实测 —— KPI（382 会话 / 3.97B tok / ¥1694.02 / 本月 ¥73.24）、时间线 70 段、模型归账、382 行会话表、CPU 仪表（进程 2.3% / 系统 24.5% / RSS 195MiB / 负载 6.04 / 运行 22h31m）全部渲染；截图 `/Users/zjy/Developer/agent/.scratch/usage-panel-after-fix.png`。
- **用户端生效**：client 模块按内容哈希分 rev，link 包改动经 client-hmr 热推，**刷新页面即可**（桌面 WKWebView 若状态恢复旧页需 ⌘R 或新窗口，见 [桌面载入历史排查](archive/2026-09/service-incidents.md#sep24-session-diagnostics)）。

<a id="v0-1-2"></a>

## 2026-11-04（usage-stats v0.1.2：会话明细分页）
- 诉求：382 行会话表全量渲染把 CPU 仪表挤到很下面。改为客户端分页：每页 20 条 +「第 a/b 页 · 共 n 条」+ ‹› 翻页（禁用态样式），搜索/排序变更自动回第 1 页；t() 占位符传对象 `{a,b,n}`（沿用 0.1.1 修复后的契约）。
- 验证：真实页面实测 20 行、「第 1/20 页 · 共 382 条」、‹ 首页禁用、翻页后首行变化（第 2 页「敏感词内容检测重对接口」）、`.us-cpu` 仪表在位。

<a id="v0-1-3"></a>

## 2026-11-04（usage-stats v0.1.3：图表布局与可读性修复——用户视觉反馈轮）
- 反馈（用户贴了视觉证据截图）：① 时间线柱状图顶部被裁切，图例（蓝/灰/橙色块）落在卡片外；② 两个图（时间线+CPU）的图例都是「彩色底块+深色字」，对比度极低认不出口；③ CPU 双折线各自独立归一化（无共享零点），尖峰一条扎进另一条带，图例悬浮在线图上方。
- 修复：
  1. TimelineChart：svg 从 `height:'100%'+preserveAspectRatio:none` 改为 `width:'100%'+height:'auto'`（viewBox 等比缩放，不再被 150px 容器裁切；容器 .us-chart 去固定高）。
  2. 两个图例统一移入 `us-section-head` 标题行（时间线卡：标题+30/90页签+图例；CPU卡：标题+图例推右），再也不出卡片。
  3. 图例样式改为「9px 色点(::before 用 --us-dot CSS 变量) + 12px secondary 文字」，正文/色点分离，对比度拉满；`.us-foot` 与 `.us-meter-label` tertiary→secondary。
  4. CpuSpark 重写：两线共享同一 Y 轴（scale=max(两线，封顶100%)，0%/50%/100% 三条网格线带 % 标签），进程 CPU>100%（多核）按 100 截平，避免尖峰压缩常态波形。
- 验证（真实页面 eval）：两卡 `.us-section-head` 内均含 us-legend（输入|缓存读|输出 / 系统CPU|进程CPU）；柱体 svg 高度=容器高度（198px，无溢出裁切）；spark 网格标签 74%/37%/0%；截图 usage-panel-v013-{top,cpu}.png。
- 踩坑小记：本次大块替换仍用 python 断言式 patch 更稳（edit 工具对旧锚有 whitespace 敏感）；手写嵌套 h() 容易数错右括号（本次 spill 过一次语法错误），改完必须 node --check。

<a id="v0-1-4"></a>

## 2026-11-04（usage-stats v0.1.4：模型归账表排序 + 首屏 5s 重试拉取）
- 诉求：按模型归账表新增排序控件——默认「最近使用」，可选「总用量」。
- 引擎：per-model 新增 `lastTs`（该模型最近一条 usage 事件时刻，parse 时 max 记录，aggregate 归并 max）；产出记录加 `v: RECORD_VERSION(=2)`，scanOnce 缓存命中条件要求 `prev.v === RECORD_VERSION`，CACHE_VERSION 升 2 ⇒ 旧缓存自动全量重扫（实测 388 会话重扫、12 个模型 lastTs 全覆盖、errors 0）。
- 客户端：模型表头加 `select`（recent/usage 两个 option，默认 recent）；排序 `recent: (b.lastTs??0)-(a.lastTs??0)`、`usage: (b.total??0)-(a.total??0)`；表尾新增「最近使用」时间列（relTime）。
- 首屏拉取策略修复：面板挂载后 fetch 循环改为「summary 为 null 时 5s 重试、就绪后回到 60s」——修掉页面在宿主冷扫描窗口打开、错过 SSE 广播后空等一分钟（面板长时间卡「正在扫描…」的元凶）。
- 真实验证（用户单标签，eval 驱动）：kpis=4、sections=4；select 默认 recent，选项 最近使用|总用量；默认顺序 v4-pro-0813(7分钟前)→grok-4.7(28分钟前)→grok-4.6(36分钟前) 严格时间降序；切 usage 后 v4-flash-0731(2天前) 反超 glm-5.2(1小时前)，排序生效。
- **Chrome/tappi 今天连环坑（重要，以后避）**：
  1. Chrome 156 内存压力下会**立即丢弃后台标签**：CDP `Target.createTarget` 出的新标签几秒后 attach 报 `No target with given id found`；`Page.navigate` 也因目标被丢弃而 12s 无响应。→ 想要隔离验证标签不可行，只能复用现存标签。
  2. 多标签时 **tappi 命令会因活动标签漂移而挂死 60s**（elements/eval/text 全部中招；url/newtab/open/click 单发通常正常）。→ 每次 tappi 前先 `tappi tab <N>` 钉住，且单条简短命令不要链 sleep。
  3. 手头第二把刀：`/Users/zjy/Developer/agent/.scratch/cdp-drive.mjs`（连接 browser ws，createTarget/attach/eval/waitFor/截图，用完 closeTarget；waitFor 由驱动侧轮询不受页面节流）。今日 `tappi refresh` 曾误刷到仅剩的用户会话标签（UI 重载、会话数据无损）——**浏览器最后手段，能不用就不用**。
