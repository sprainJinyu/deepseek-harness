# Threadflow 线程看板

[返回本机 dsh 台账](../LOCAL_LEDGER.md)

<a id="status"></a>

## 当前状态（2026-11-17）

- **在用版本**：`@local/threadflow-v2`（0.1.0），web profile 以 link 装入。legacy `@local/threadflow`（0.3.0）源码仍在 `~/Developer/agent/dsh/plugins/threadflow`，已不在 profile `dependencies`，只作历史参考，明细见 [archive/2026-11/threadflow.md](archive/2026-11/threadflow.md)。
- **最新工作面**：详情页「成果 / 执行 / 处理 / 记录」四页签 + 地址栏深链（`#thread=…&view=…&ticket=…&task=…&question=…&event=…`）；首页推进轨道、编队总览、状态筛选抽屉；报告契约 v2（`result.summary` + `analysis`，`attempts.report_contract`，SQLite schema v6）。
- **验证口径**：最近一轮 `typecheck`/`build` 通过、264/264 测试绿；但多条记录都写明 **「未重载插件、未操作真实线程」**，浏览器验证走的是隔离 workbench + Chrome CDP。

## 待办 / 未闭环

- V2 尚未在真实线程上跑通一轮（重载插件 + 真工单 + 真人工事项），不算验收。
- `need-approval / need-merge-confirm / need-deploy-human` 三个状态没有实际产生路径，总览仅在真实 block 存在时才展示。
- 历史报告不能补出结构化摘要，只能走 `conclusionDigest` 兼容。
- 11-10 的「报告索引迁移与故障运行版本推断」仍待核实。

## 关键坑（踩过就写这里）

- **位置更新是 patch 合并**：清除字段必须显式写 `undefined`，否则旧 `evidenceId` 残留并写回地址（d1117-03）。
- **页签被残留 taskId 拉回**：`resolveDetailLocation` 要保留任务上下文但尊重显式 view，ticketId 只作定位（d1117-04）。
- **复核绑定**：`reviewKey` 覆盖结论/限制/引用/未纳入结论的补充，`analysisRef` 相同也要重新核对；请求变化后冻结旧快照并阻止批准（d1117-04）。
- 早期 UI 迭代的坑（卡片尺寸跳动、切卡方向、hover 透视）见归档 d1106 系列。

## 明细（V2）

<a id="d1117-01"></a>

## 2026-11-17 · Threadflow V2 交互连续性第四轮

- ①时间线事件增加确定性稳定身份（内容哈希，不用数组下标），`DetailLocation` 支持 `event=` 深链并校验失效；首页最近推进事件可点击进入执行/记录页签，执行编队事件选择写回地址，记录页时间线高亮目标事件。②首页状态筛选收进抽屉/条件条，避免与推进范围交叉两排；③提交回执增加返回现场/下一项待办与结案消失解释；④异常证据字段化；⑤页签键盘切换聚焦与 aria-live；⑥补 30 条线索长标题、并行阶段预览、事件身份/深链、回执分类、异常证据等测试。typecheck/build 通过，264/264 测试。未重载插件、未操作真实线程。

<a id="d1117-02"></a>

## 2026-11-17 · Threadflow V2 交互连续性第三轮（P1/P2 收尾）

- ①状态筛选收进“状态筛选”抽屉，首页只保留搜索与推进范围，生效条件显示在条件条并可一键清除；②提交回执增加“返回推进现场”“下一项待办”，结案说明该线索将不再出现在进行中/待处理筛选；③异常证据改为字段化展示（标量行内、结构化收进可展开原文），不再默认整段 JSON；④页签键位切换后聚焦新页签并增加 `aria-live` 视图播报；⑤320px 真实浏览器检查无横向溢出，骨架屏/减少动态/窄屏规则生效。新增回执分类测试（成功但刷新失败、网络未知复用 commandId）、异常证据字段测试、首页筛选抽屉测试。typecheck/build 通过，260/260 测试；截图 `.scratch/visual/runtime-320.png`。未重载插件、未操作真实线程。

<a id="d1117-03"></a>

## 2026-11-17 · Threadflow V2 待办/浏览上下文分离（Codex P2）

- `DetailLocation` 现在区分“正在处理的 task/question”与“正在浏览的 ticket/evidence”：在成果/执行页查看工单 B 时保留 taskId A 但不再用 A 的 ticketId 覆盖 B；回到处理页时恢复 A 的工单、问题并清空 B 的 evidence/stage/attempt。关键修复点：位置更新是 patch 合并，清除字段必须显式写 `undefined`，否则旧 evidenceId 会残留并写回地址。补测完整路径“待办 A → 执行 B → 证据 B → 返回处理 A”（含 URL 不残留 B 证据、回答框与高亮回到 A），并用隔离 workbench + Chrome CDP 实测通过；typecheck/build 通过，257/257 测试。未重载插件、未操作真实线程。

<a id="d1117-04"></a>

## 2026-11-17 · Threadflow V2 交互连续性复核第二轮（Codex 4 项）

- ①切换页签不再被残留 taskId 拉回处理页——`resolveDetailLocation` 保留任务上下文但尊重显式 view，ticketId 仅作定位上下文；②授权请求身份加入动作/作用范围指纹，并新增 approvalBinding：请求变化后冻结旧快照、阻止批准并提示重新核对；③`reviewKey` 改为覆盖结论/限制/引用/未纳入结论的补充，`analysisRef` 相同也会触发重新核对；④执行页“查看工单”改为先切成果视图再展开目标工单。同时补：处理区同屏上下文（问题/工单/已知 trace/请求范围与影响）、结论区 evidenceId 深链自动展开证据、页签方向键与 roving tabindex、骨架屏、`prefers-reduced-motion`、≤520px 窄屏与 16px 输入防缩放。验证：typecheck/build 通过，256/256 测试；Chrome CDP 整链“处理→成果→证据展开→执行查看工单→返回处理”通过，截图 `.scratch/visual/runtime-chain.png`。未重载插件、未操作真实线程。

<a id="d1116-01"></a>

## 2026-11-16 · Threadflow V2 交互连续性 P0/P1 首批（Codex 复核五处断点）

- ①详情新增“成果/执行/处理/记录”页签，视图状态写入 `#thread=…&view=…`（同页 replace、跨页 push）；工单/阶段/人工事项可带 ticket/task/question 深链。②失效人工事项不再自动展示另一道问题的回答框：保留失效身份、显示当前事项选择器，归一化跳过 staleTask。③复核绑定 reviewKey：同一成果集合内允许版本推进，结果变化冻结旧审阅快照并阻止 close/rework，必须显式“查看并重新核对”。④复核工作区同屏展示主结果、其他阶段结果、异常结果、全部相关限制与未消费补充；复核意见/修复计划按线程草稿缓存在卸载与返回后保留。⑤编队节点/泳道/尝试选择反向写回详情位置，地址、高亮与编队选择同源。⑥首页滚动位置改存 `.tf-root.scrollTop`，`history.back` 与直链返回均恢复；直链进入不再误用 `history.back()` 离开应用。验证：`typecheck`、`build` 通过，246/246 测试；隔离 workbench + Chrome CDP 实测“成果↔处理页签切换、复核意见跨页签/返回保留”，截图 `.scratch/visual/runtime-tabs-draft.png`。未重载插件、未操作真实线程。

<a id="d1116-02"></a>

## 2026-11-16 · Threadflow V2 复核补口（同日）

- ①旧四行不再能绕过新契约——`Attempt.reportContract` 持久化（SQLite schema v6，`attempts.report_contract`），新派发 Attempt 标记 `summary`，`reportWork` 默认强制 `summary+analysis`；仅未标记的存量 Attempt 在显式 `allowLegacyReport: true` 时可写旧四行，并落 `reportFormat='legacy'` 标记，默认拒绝；历史报告读取不受影响。②引用可定位性——`ResultReference` 新增 `evidenceId`，契约要求每个引用至少带 `evidenceId` 或结构化 locator（URL / 文件:行号 / traceId:… / evidence:<id>）；服务端按 `EvidenceRegistry` 校验 `evidenceId` 确属本工单授予证据，`work_read` 返回 `evidenceManifest` 供引用；UI 工单完整记录提供“查看证据”按钮，经新增 `GET /threadflow-v2/api/evidence` 只按授权证据读取并内联预览。验证：`pnpm typecheck`、`pnpm build` 通过，222/222 测试通过；用隔离 workbench + Chrome CDP 在真实浏览器完成“展开完整记录 → 查看证据 → 内容加载”点击闭环并截图。演示台路由改为通用分发已注册 exact 路由（modules/attachments/evidence），仅影响本地 demo。dist 已构建；未重载插件、未操作真实线程。

<a id="d1116-03"></a>

## 2026-11-16 · Threadflow V2 结果展示与报告契约改造（源码与构建完成，未加载到运行中线程）

- 线程详情首屏新增“当前进展 / 已完成与发现 / 需要你处理”总览（Web 端按真实状态本地计算，不新增模型汇总调用）；线程信息与补充线索默认收起，暂停/关闭移入“次要操作”，工单导航改完整角色名。工单卡保留“状态→任务→结论→依据→未完成→完整记录”，新增“结果摘要 / 完整分析”分层与独立人工事项行，完整记录按“完整分析 / 任务与计划 / 执行流水”组织；旧报告走 conclusionDigest 兼容并过滤章节标题/半截路径。报告契约 v2：`result.summary`（结论≤100、发现≤3×50、未完成≤2×50、引用≤3、正文≤350）与 `analysis`+`analysisRef`，`threads.analyses_json`（schema v5）；`saveWorkAnalysis` 先独立落库，摘要校验失败返回 `ResultContractError` 且不标记交付、可修正重交；`authorizationUsed` 保留为审计。`threadflow_work_report` 新增 summary/analysis 参数并保留旧四行兼容，`work_read` 的 dependencyResults 携带摘要与完整分析正文。验证：`pnpm build` 通过；`pnpm test` 215/215；合成执行中/待人工/复核三态及完整分析展开经 headless Chrome 截图目检。dist 已构建，插件为 link 安装，宿主重新加载 `@local/threadflow-v2` 后生效；未重启全局服务、未加载运行中真实线程、未改写历史报告。已知限制：`need-approval/need-merge-confirm/need-deploy-human` 目前无实际产生路径（总览仅在真实 block 存在时展示）；旧报告不能补出结构化摘要；授权/审批仍由既有异常卡与问答面板承载。

<a id="d1110-01"></a>

## 2026-11-10 · Threadflow V2 两个真实只读用例推进到 review

- 针对性验证1/1及插件构建通过，实际插件管理页重新加载生效，未重启全局服务。图谱三工单 completed，滔米搜索一工单 completed，均保留人工复核、不结案；报告的索引迁移与故障运行版本推断尚待核实。详见[验收交互文档](/Users/zjy/Developer/personal/wiki-note/dsh-superagent/方案设计/验收交互文档.md)。用户要求现阶段只测必要主流程，中断人工重触发，不扩展极端场景或自愈。

<a id="d1116-04"></a>

## 2026-11-16 · Threadflow V2 新增只读执行编队视图

- 工单依赖图、按真实时间对齐的尝试泳道、会话关联及事件联动；通过 dsh-context 0.82.0 Fleet 接口读取所选会话通讯，保留宿主结算与业务交付区别。未改调度/授权/持久化，未重载真实插件。接口版本边界、验证与未完成项见 [对接说明](/Users/zjy/Developer/agent/dsh/plugins/threadflow-v2/docs/FLEET_INTEGRATION.md)。

<a id="d1116-05"></a>

## 2026-11-16 · Threadflow 首页按编队总览思路优化

- 新增统计卡、当前筛选范围内的待处理队列与最近阶段成果，原始反馈默认折叠，保留原线索列表及归档入口。类型检查、插件构建和 31 项针对性测试通过；尚未做运行页面视觉验收，未重载插件。

<a id="d1116-06"></a>

## 2026-11-16 · Threadflow 首页落实已确认视觉稿

- 推进轨道、人工事项侧栏、所选成果与最近记录联动；按真实工单阶段生成轨道，保留原流程和折叠列表。类型检查/构建与 39 项针对性测试通过；真实组件合成数据浏览器验证 1440 至 320px、选择/筛选/详情往返通过。未重载运行插件。见 [首页说明](/Users/zjy/Developer/agent/dsh/plugins/threadflow-v2/docs/LIVE_DESK.md)。
