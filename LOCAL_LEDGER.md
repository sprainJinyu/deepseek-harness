# LOCAL_LEDGER — 本机 dsh 运维与改动索引

> 短条目留在原地，长内容按主题抽出去。
> 每次本地改动、构建或排障有结论时，按日期追加。明细已有同主题文档时续写，并在这里留一条摘要和链接。

## 1. 本机入口

- 源码与 CLI：本仓库是个人 fork，入口为 `/opt/homebrew/bin/dsh`，由 mise 的 Node 24 运行。
- Web：launchd `com.deepseek.dsh-web`，配置在 `~/Library/LaunchAgents/com.deepseek.dsh-web.plist`，入口 `~/.local/bin/dsh-web-service`，本地端口 3080。
- 桌面：`/Applications/DeepSeek Harness.app`，原生 WKWebView 加载本机 Web 服务。
- 日志与会话：`~/logs/dsh/dsh-web.log`、`~/.dsh/sessions/`。会话格式的历史更正见 [v4 活动检查](local-ledger/service-incidents.md#oct26-followup)。
- [运行拓扑与配置位置](local-ledger/runtime-and-build.md#runtime) · [构建与重启](local-ledger/runtime-and-build.md#build) · [观测与排障](local-ledger/runtime-and-build.md#diagnostics) · [上游讨论](local-ledger/runtime-and-build.md#upstream)

## 2. 待核事项

以下为原账本留下的待核项。状态以对应明细和后续记录为准。

- `dsh-root` 构建缺失类型入口，以及 dock 分支的 WIP 类型错误，见 [构建已知坑](local-ledger/runtime-and-build.md#build)。
- 9 月的载入历史卡顿与流截断排查，见 [会话排查与后续问题](local-ledger/service-incidents.md#sep24-session-diagnostics)。

## 3. 变更记录

以下记录保留当时的验证与生效状态。

- 2026-11-06 · Threadflow 编码 hold 调度修复：每次 dispatch 按 codingReady 清除两种旧能力 hold，其他 hold 保留；启动恢复清除旧 hold 时暂停相关待执行线程，避免更新即启动业务。100 项 Node 测试通过，插件重新启用 applied。取消发布线程 1ac3d468 的原编码工单 1123ef1c 已无 hold、仍 pending，无 activeAttempt；由用户在看板恢复触发，未代为执行业务。

- 2026-11-06 · Threadflow 实现审查修复（build=0.2.5-review-fix）：新增 `coding-state.js`（提案摘要、审批卡绑定、编码操作预占）。P1-1 审批准改为 `coding-scope:<id>:<digest>` 绑定不可变提案，过期拒绝；P1-2 编码完成加 `validateCompletion` 门禁（已批准范围+成功验证回执+scopeId+当前哈希一致），`replace` 清除旧回执，`codingOperation` 持久化 started/finished/unknown 预占阻止未知操作完成；P2-5 `secure()` 预设切换时清除旧 restrict 重挂编码工具；P2-7 `verify` 同步 reserve 消除并行窗口，`replace` 用 release() 代替裸 busy.delete。109 项 Node 测试通过，插件重装 applied。未触发业务工单，取消发布线程仍等待用户看板恢复。待讨论项：P1-4 反馈投递时机、P2-6 跨工单证据引用方式、README 文案、生产预设与图片证据能力。详见[实现审查](../wiki-note/dsh-superagent/方案设计/实现审查-2026-11-06.md)。

- 2026-11-06 · Threadflow 信息门禁与反馈投递（build=0.2.6-gate-feedback）：①3.1 信息门禁：测试排障工单 submit 时宿主硬校验 project/branch/deploymentEnv（featureEnv 可选），缺任一字段自动转 ask，不拆单；PERSONA 同步要求模型先从线程信息提取这些字段。②P1-4 反馈投递：工单 running 时收到反馈，直接 followup 到 worker 会话，消息标注"不视为新授权"，Worker 自行判断在不在范围内，超范围交还 returned 触发重新评估。③图片附件：`engine.read` 显式返回 `attachments`（URL 列表），授权中提示"线索包含图片附件时结合图片内容判断"。④第 7 步编码后机械步骤方案已出（[编码后机械步骤实现方案](../wiki-note/dsh-superagent/方案设计/编码后机械步骤实现方案.md)），待 Gemini 实现。112 项 Node 测试通过，插件重装 applied，build=0.2.6-gate-feedback 已验证。未触发业务工单。

- 2026-11-06 · Threadflow 按流程设计只读审查：98 项 Node 与 18 项 Python 测试通过；另以纯内存状态复现审批文本/真实范围不绑定、编码未经验证可完成、repair hold 阻塞派发、普通反馈未投递原工单。还发现原会话预设切换、跨单证据读取及验证预占缺口。未改插件、未重启、未运行真实业务。详见[实现审查](../wiki-note/dsh-superagent/方案设计/实现审查-2026-11-06.md)。

- 2026-11-06 · Threadflow build=0.2.4-coding-worker 已安装（application=applied）。编码工单走独立预设：核对工程、分支和完整路径，看板批准精确范围后才改文件并做 IDEA 编译或已有测试，再四行回写。既有唯一标识编码工单 52aa8902 已接续执行，会话 9781ed87；分析工单保持完成，未新开单，主会话未改 member-ai-center。文件适配器不是强 OS 沙箱。

### 2026-09

| 日期 | 位置 | 内容 | 上游关联 | 状态 |
|---|---|---|---|---|
| 09-22 | commit `f7d4c26ee0`（dock 分支） | ModelSelect：组件内 mousedown 引起的 null 失焦不关菜单（`downInsideRef`）+ 2 条回归测试 | #6997 #7442 #7302 #7002 | 已提交、已验证（桌面+Chrome） |
| 09-22 | commit `9fc1678c25`（dock 分支） | frontend-static：index/HTML 响应 `cache-control: no-store` | （独立缺陷，上游未见同款报告） | 已提交、已验证 header |
| 09-22 | 分支 `fix/webkit-blur-index-cache`（已推 origin） | 上述两 commit 的 cherry-pick（`8fa1446b2e`/`a0f0eab97f`），基于 upstream 0.1.7-alpha.1 | 供上游 PR | **PR 未建**（见 [PR 排障记录](local-ledger/runtime-and-build.md#diagnostics)）；worktree 内 21/21 测试绿 |
| 09-22 | #6997 回帖 | 中文回帖：复现证据+根因+方案+回归测试+分支引用 | comment `#discussioncomment-18552786` | 已发布 |
| 09-24 | **未提交** `packages/session/session-persistence-jsonl/src/index.ts` | `ZSTD_DECODE_YIELD_INTERVAL_MS` 500→10 | #6978（社区基准：最大阻塞 ~700ms→~170ms） | 已进 lib，**待守护重启生效**（idle watcher） |
| 09-24 | **未提交** `packages/api/session-controller/src/client/sessions/session.ts` | `doOpen` 加 30s 天花板自愈 resync + finally 无条件 markDirty | #7527（generation 变化时 openState 永久 loading） | 已进 client lib，**待重启生效** |

> 提交约定：commit message 末尾 `Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>`

- 2026-09-24 · 会话解码让出与载入历史自愈补丁构建。[明细](local-ledger/service-incidents.md#sep24-session-fixes)
- 2026-09-24 · Web 启动时插件激活失败。[明细](local-ledger/service-incidents.md#sep24-web-boot)

### 2026-10

- 2026-10-08 · 升级至 v0.2.1-alpha.1。[明细](local-ledger/upgrades.md#alpha-1)
- 2026-10-10 · 移动端远程访问与免密改造。[明细](local-ledger/runtime-and-build.md#mobile-access)
- 2026-10-13 · 升级至 v0.2.1-alpha.2。[明细](local-ledger/upgrades.md#alpha-2)
- 2026-10-14 · 升级残留修复与健康检查。[明细](local-ledger/upgrades.md#oct14-cleanup)
- 2026-10-14 · 升级残留复核收尾。[明细](local-ledger/upgrades.md#oct14-review)
- 2026-10-19 · 升级至 v0.2.1-rc.2。[明细](local-ledger/upgrades.md#rc-2)
- 2026-10-19 · 历史委派插件安装与踩坑。[明细](local-ledger/dev-playbook-integration.md#ops-dispatch)
- 2026-10-24 · 升级至 v0.2.1-rc.3。[明细](local-ledger/upgrades.md#rc-3)
- 2026-10-26 · 后台无响应，采样后重启恢复。[明细](local-ledger/service-incidents.md#oct26-hang)
- 2026-10-26 · 补查中断会话并更正 v4 活动检查。[明细](local-ledger/service-incidents.md#oct26-followup)
- 2026-10-28 · 委派入口收敛并验证主力实例切换。[明细](local-ledger/dev-playbook-integration.md#dispatch-consolidation)
- 2026-10-28 · 源码 502 与重复排查复盘。[明细](local-ledger/dev-playbook-integration.md#sourcegraph-502)
- 2026-10-28 · 生产／测试场景工作区调研
  - 本机 skill-filesystem 以最近 .git 为项目根，缺 Git 时使用 cwd；普通仓库子目录不会自动隔离根技能。用户希望同时支持 DSH、Codex、反重力，当前建议同级场景工作目录，公共场景定义与工具仍维护在 dev-playbook。
  - ops-dispatch 的 inWorkbench 目前只匹配 dev-playbook 及子目录；若后续创建同级场景，须明确登记范围或验证公共规则加载，不能假定已继承委派提示／旧专员检查。此次仅调研记录，未改 profile、插件代码、主力进程或模型配置。
  - 方案与待验收项：dev-playbook/ops/07-架构与知识/场景工作区方案.md。
- 2026-10-28 · 场景日志 Skill 接入，真实 profile 零模型验证。[明细](local-ledger/dev-playbook-integration.md#scene-logs)
- 2026-10-29 · 角色原生 Skill 发现适配，当时主力待启用。[明细](local-ledger/dev-playbook-integration.md#role-skills)
- 2026-10-29 · fee2c9c0完整会话复盘，未改运行态
  - 核对至seq796：60分05秒、106模型步骤、118工具调用；关键偏差是把报错当库内事实、实际定义带128前缀仍沿删索引绕过、工具返回字段／SQL错误误读、已读IDEA优先及test包含编译规则仍走重复Maven验证。新查库短规则已在seq361的system/message出现，说明后续绕行不能全部归于旧上下文。未接管原任务、未重启主力或回滚业务提交；完整证据与针对性建议见dev-playbook/ops/07-架构与知识/案例复盘/2026-10-29-DSH数据库归属不明仍试查.md#全程补查不直接的步骤及交付问题。
- 2026-10-29 · 分析场景重复编译与退出码复核。[明细](local-ledger/dev-playbook-integration.md#compile-review)

### 2026-11

- 2026-11-06 · 升级至 v0.2.2-rc.1 并全量守护本地定制特性与插件。[明细](local-ledger/upgrades.md#v0-2-2-rc-1)
  - 平滑合并官方最新大版本候选版 `dsh-v0.2.2-rc.1`（合入 7013 个提交），环境升级锁定 Node 24（`v24.22.2`）。
  - 无损保留 17 项插件与本地定制：AlertBlock / MermaidBlock 渲染、macOS Dock 关注徽标（`DesktopAttention`）、会话行内重命名、工作区跳转定位、会话收藏（`session-favorites` v0.6.0）、模型额度（`model-quota` v0.2.0）、Threadflow（build=0.2.6-gate-feedback）等。
  - 双模型网关保持完好：官方 DeepSeek API Key 成功载入 2 个模型，公司私仓与 Magpie 网关 100% 连通。
  - 测试与构建验证：生产构建 10/10 门禁全通；UI 模块 107/107 文件（2564/2564 用例）全绿；Threadflow 112/112 单测全绿；Model Quota 8/8 单测全绿。
  - 服务平滑热重启成功，`dsh --version` = `0.2.2-rc.1`，各插件扩展端点与 Web 服务 100% 存活。

- 2026-11-05 · Threadflow 评估会话创建与配置只读核对：Host 经 `engine.kick → dispatch → driver.ensure → agents.create/resume → agent.followup` 唤醒，一线程复用一个独立 session；创建/冷恢复显式读取 `agentDefaultModel.currentSelection()`，已有内存 Agent 直接复用，不从触发主会话继承模型。当前 3080 API 返回默认 `openai-codex / gpt-6.1-sol / medium`、build `0.1.0-review1`，两条线程 waiting；这仅证明当前默认配置，不证明已有会话实际模型。preset 的 complete persona、关闭 runtime context，配合 tools.restrict 和 Host guard 仅放行 read/submit；本轮未新起模型、未改插件或运行配置。证据：`/Users/zjy/Developer/agent/dsh/plugins/threadflow/index.js`、`engine.js`、`cordis.patch.yml`。

- 2026-11-02 · 升级至 v0.2.1-rc.5。[明细](local-ledger/upgrades.md#rc-5)
- 2026-11-02 · Markdown 增强，支持 GitHub Alerts、Mermaid 与表格样式。[明细](local-ledger/session-ui.md#markdown)
- 2026-11-02 · 会话排序、置顶与收藏扩展点调研。[明细](local-ledger/session-favorites.md#research)
- 2026-11-03 · recent-sort 安装与收藏插件 v1。[明细](local-ledger/session-favorites.md#v1)
- 2026-11-03 · 窄屏完全折叠侧栏，并适配收藏面板和快速切换。[明细](local-ledger/session-ui.md#narrow-sidebar)
- 2026-11-03 · 双击会话行就地改名，当时未提交。[明细](local-ledger/session-ui.md#inline-rename)
- 2026-11-03 · 归档保留插件装入 Web profile。[明细](local-ledger/archive-retention.md#initial)
- 2026-11-03 · 归档保留改为审批门控，核实 Host 插件可热重载。[明细](local-ledger/archive-retention.md#approval)
- 2026-11-03 · 收藏 v2 改为 Host 共享存储。[明细](local-ledger/session-favorites.md#v2)
- 2026-11-03 · 收藏 v0.3.0 增加跨工作区最近 10 条。[明细](local-ledger/session-favorites.md#v0-3-0)
- 2026-11-03 · 用量统计插件上线，含 token、成本、预算与 CPU。[明细](local-ledger/usage-stats.md#initial)
- 2026-11-03 · 视觉风格插件增加五种全应用风格。[明细](local-ledger/style-switcher.md#initial)
- 2026-11-03 · 四座建筑的 WebGL 面板。[明细](local-ledger/landmarks-3d.md#initial)
- 2026-11-03 · 收藏 v0.3.1 最近面板剔除子会话。[明细](local-ledger/session-favorites.md#v0-3-1)
- 2026-11-03 · 商家券补同步复盘，重复调用未硬停与模型侧 prefill 慢。[明细](local-ledger/dev-playbook-integration.md#coupon-review)
- 2026-11-03 · 收藏 v0.3.2 对齐宿主菜单行与切换入口。[明细](local-ledger/session-favorites.md#v0-3-2)
- 2026-11-04 · 用量统计 v0.1.1 修复面板一闪即空。[明细](local-ledger/usage-stats.md#v0-1-1)
- 2026-11-04 · 用量统计 v0.1.2 增加会话明细分页，实测每页 20 条。[明细](local-ledger/usage-stats.md#v0-1-2)
- 2026-11-04 · 修复刷新后主题被宿主设置覆盖。[明细](local-ledger/style-switcher.md#refresh-fix)
- 2026-11-04 · 收藏 v0.3.3 最近面板复用宿主 StateDot。[明细](local-ledger/session-favorites.md#v0-3-3)
- 2026-11-04 · 用量统计 v0.1.3 修复图表裁切、图例与 CPU 轴。[明细](local-ledger/usage-stats.md#v0-1-3)
- 2026-11-04 · 用量统计 v0.1.4 增加模型归账排序与首屏 5 秒重试。[明细](local-ledger/usage-stats.md#v0-1-4)
- 2026-11-04 · 输入栏增加 SuperGrok 周限额入口，修复点开即消失。[明细](local-ledger/grok-quota.md#v0-1-0)
- 2026-11-04 · 收藏与最近合并为一个「会话」面板，最近条数可调且已收藏不再重复出现。[明细](local-ledger/session-favorites.md#v0-4-0)
- 2026-11-04 · 工作区标题栏增加定位到当前会话的准星按钮，未提交。[明细](local-ledger/session-ui.md#locate-current)
- 2026-11-04 · 对话标题可双击改名，工作区标题栏可搜索并跳转到目录。[明细](local-ledger/session-ui.md#locate-current)
- 2026-11-04 · 会话面板支持左右拖拽收藏和移出。[明细](local-ledger/session-favorites.md#v0-4-1)
- 2026-11-05 · 右侧栏工作区摘要插件 `@local/workspace-brief` 装入 Web profile（`application: applied`）。目录取会话工作目录，Git 只读已登记工作区内的仓库；`/Users/zjy/Developer/agent` 当时不是 Git 仓库。源码在 `~/Developer/agent/dsh/plugins/workspace-brief`。
- 2026-11-05 · 会话 750358 连续模型请求 400，仅诊断；历史消息兼容性为候选，具体上游原因未暴露。[明细](local-ledger/service-incidents.md#nov05-session-750358)
- 2026-11-05 · 会话 750358 继续诊断：同源 Qwen／DeepSeek 对照均确认 seq84 无关搜索结果触发输入内容审核；更正 `</think>` 主要嫌疑，未改原会话。[明细](local-ledger/service-incidents.md#nov05-session-750358)
- 2026-11-05 · Grok 周限额入口移至输入栏模型选择器旁的 `conversation.input.right`，与 Codex 订阅额度并列，live slot 和桌面截图已验证。[明细](local-ledger/grok-quota.md#composer-position)
- 2026-11-06 · Threadflow v0.2.1 补齐测试工单独立执行→四行回写→自动复核；当前 build=0.2.1-workers3、管理器 application=applied。既有 Ai-center 工单 99d14a71 保持原单、执行会话 c5c938d9 保持原会话，实际查询后 completed，线程 6a51a14b 自动复核 closed。50 项 Node 回归通过，原 Python 18 项有效验证复用；已核对日志聚合 21 个 logger×特征环境分组及20个小时分组均合计166条。修复旧 Grok 401 笼统报错、错误 /dev/null 凭据覆盖、缺少已登记日志目标、任务问题被追问覆盖，以及调度泵重入丢唤醒问题。未改业务代码/配置、未部署、周期关闭。新增执行卡片 Client 注册活跃，但当前用户在其他设置页面，未打断其操作做截图。详见[插件验收说明](</Users/zjy/Developer/agent/dsh/plugins/threadflow/README.md>)。
- 2026-11-05 · Threadflow v0.1 线程看板插件安装到当前 web profile（管理器 `application: applied`，本机 HTTP 已验证）。[源码及说明](</Users/zjy/Developer/agent/dsh/plugins/threadflow/README.md>)；数据独立放 `~/Developer/agent/dsh/runtime/threadflow`。统一事件、TB 手动单条适配、独立评估会话、人工问题与只读工单提案、动作日志；周期关闭，不执行 Work Agent。21 项 Node 与 18 项 Python 离线测试通过；真实模型合成线程已进入 waiting 并写回问题。首次发现程序创建 Agent 不自动继承默认模型，已通过 `agentDefaultModel.currentSelection()` 显式传 agentOptions 修复。已修复复核发现的已提交恢复、旧版出票及投影失败吞调度问题。Host 源码修改不会自动热更新，本轮用管理器卸载/重装插件后核对 build 标识生效，未重启主力 DSH。解锁后追加验收：真实 HTZSZX-457 已经采集、唤醒评估并回写待人工；重复采集 duplicate=true。修复 TB 重定向 `/bug/section/all/task/…` 的来源身份匹配，以及 Client 文案需显式 locale.register 的遗漏；刷新后原生 DSH 中文看板、卡片、详情和人工答复入口已读 AX/截图确认。浅色、英文切换及管理器图标渲染仍未现场验收，未代用户答复真实问题，不宣称已完成真实业务的答复后拆单。

- 2026-11-06 · 手机经 Tailscale 访问 8443 卡顿诊断（仅诊断，未改运行态）。结论：手机 peer 无直连端点，全部走 `relay "hkg"`，`tailscale ping` 实测 446–1352ms/包，故 HTTPS+WS 首屏近乎不可用。本机侧 NAT 友好（`UDP: true`、`MappingVariesByDestIP: false`、`1.104.5`），macOS 防火墙关闭、无 exit node。关键嫌疑：Clash Verge（root 跑的 verge-mihomo，utun4/198.18.0.1）把 0.0.0.0/0 拆段全部纳入 TUN，路由表仅 `100.64.0.0/10` 归 tailscale utun7，因此 DERP 探测与 hole-punch 探测都经代理出口——netcheck 显示广东电信出口「最近 DERP = lax 159ms、hkg 210ms」即其指纹。待验证：临时关闭 Clash TUN 后复跑 `tailscale netcheck` + `tailscale ping 100.95.45.42`，若转 direct 且 hkg 降至几十 ms，则在 Clash Merge 配置永久排除 Tailscale（`tun.route-exclude-address: [100.64.0.0/10]` + DERP 直连规则）；若仍 relay，则为手机侧运营商 CGNAT/华为后台冻结，需放行 Tailscale 自启动与后台活动。证据：`tailscale status --json`、`tailscale netcheck`、`netstat -rn -f inet`、`tailscale serve status`（8443→127.0.0.1:3080）。
- 2026-11-06（续）· 手机 relay 卡顿：已定位并下配置修复，待重载生效。用户确认此前已在 Clash Verge 全局 Merge 放行 Tailscale，但只排了 `100.64.0.0/10`（虚拟网段），**未排除 DERP 中继本体**，实测 `route -n get 103.6.84.152`（hkg）仍为 `utun4/198.18.0.1`，因此 Mac 上报给控制面的公网地址是代理出口，洞永远打不成（peer `Addrs: None`、`Relay: hkg`）；同时 `prepend-rules` 的 `AND,((NETWORK,udp),(DST-PORT,443)),REJECT` 把 DERP-over-UDP 打成 TCP 中继，蜂窝链路上队头阻塞放大卡顿。次要点：Merge 写 `stack: system`，运行时 `/configs` 实际是 `gVisor`（被 UI 覆盖），gVisor 下 DIRECT 不保留源端口，故进程类规则 `PROCESS-NAME,...,DIRECT` 对打洞无效，只有 IP 层 `inet4-route-exclude-address` 可行。改动：`~/Library/Application Support/io.github.clash-verge-rev.clash-verge-rev/profiles/Merge.yaml` 增 6 个 DERP /24（hkg 103.6.84/205.147.105、lax 192.73.244/208.111.40、sfo 192.73.252/208.111.34）到 `inet4-route-exclude-address`，并在 UDP:443 REJECT 之前插入同 6 段的 `IP-CIDR,...,DIRECT,no-resolve` 兜底；DERP 网段取自 `https://controlplane.tailscale.com/derpmap/default`（现网多为 Cloudflare/Hetzner /26，会漂移，必要时需定期刷新）。ruby YAML 校验通过。Verge 无 profile 文件监听（verge.yaml 无 monitor 项），需手动「重启内核/重载配置」；重载后验收：`route -n get 103.6.84.152` 应为 en0、`tailscale netcheck` hkg 降至数十 ms、`tailscale ping 100.95.45.42` 出现 direct、`tailscale status` 手机行不再显示 `relay "hkg"`。手机在同一家用 WiFi（Mac 172.31.20.167/24）却仍无 LAN 直连，`172.31.0.0/16` 本已排除，需继续查 AP 客户端隔离或华为后台冻结 Tailscale UDP。
- 2026-11-06（再续）· 更正上一条的落点：`profiles.yaml` 中订阅 `RDSCU7KMI5lk` 的 `option.merge: mwwvhzLycUDG`，**订阅级 Merge 在全局 Merge 之后应用且列表整体覆盖**，故先写入全局 `Merge.yaml` 的 6 个 DERP /24 被订阅级文件的 5 条旧排除段压掉，实测用户「重启内核」（verge-mihomo 新 PID 90085，01:26:01，说明重启会重渲染 runtime config）后运行时 `inet4-route-exclude-address` 仍为 5 条、`route get 103.6.84.152` 仍 utun4。已把同样的两处改动落到真正生效的 `profiles/mwwvhzLycUDG.yaml`（排除段 5→11 条；UDP:443 REJECT 之前插 6 条 `IP-CIDR,...,DIRECT,no-resolve`），ruby YAML 校验通过；`Script.js`/`sHm9UT1fjZ75.js` 未触碰 tun/rules，无二次覆盖风险。新增旁证：重启后 `tailscale netcheck` 由 `MappingVariesByDestIP: false / 58.250.132.162:57399` 变为 `true / :1044`，即同一公网 IP 对不同目的地呈现不同端口——mihomo 按目标另开 socket 重发包的指纹，等价于对称 NAT，洞打不成；而 tailscaled 本身稳定绑 `udp *.41641`。待用户再次重启内核后验收：排除段应为 11、`route get` 应转 en0、hkg 延迟应显著下降、`tailscale status` 手机行应脱离 `relay "hkg"`。
- 2026-11-06（热改结论）· 排除段无法用 mihomo API 热生效：脚本 `.scratch/ts_derp_hotfix.sh` 先快照 `/configs`，再以保留 `device/stack/dns-hijack/auto-route/auto-detect-interface/gso-max-size/inet4-address` 的完整 tun 段 `PUT /configs`（5→11 条），返回 **HTTP 204 但运行时 `inet4-route-exclude-address` 仍为 5 条**，即 verge-mihomo v1.19.32 对 tun 路由排除字段的更新被忽略；脚本已按预案回滚（rollback 204），运行态无残留。结论：磁盘 Merge 改好后**只能靠 Verge 重新渲染 runtime config**（重启内核，或切一次 TUN 开关）才生效。unix socket `/var/run/clash-verge-service/users/501/verge-mihomo.sock` 对本机用户免鉴权，可 GET/PUT，仅作诊断用。
- 2026-11-06（Magpie 接 DSH）· DSH 增量接入 Magpie 订阅网关：`~/.dsh/profiles/web/cordis.patch.yml` 的 `llm-pi-ai providers` 末尾新增 `magpie` provider（`api: anthropic-messages`、`baseURL: http://127.0.0.1:3425`、`headers: Authorization: Bearer magpie`，参照 `local-mlx` 的 headers 免 apiKeyEnv 先例），暴露 3 模型：`codex/gpt-6.1-sol`(ctx 500k)、`grok/grok-4.7`(ctx 256k，注意网关口径)、`antigravity/gemini-3.8-flash`(ctx 1048576)；`top-zjy`/agent-default-model 零改动，**需 dsh-restart 生效（用户自行定时）**。gateway `/v1/messages` 三模型实测流式+thinking 正常。⚠️ 关键坑：gemini-3.8-flash/-tiered 被 Google **geo-block**（"User location is not supported"，模型级非账号级；同 provider claude 通道不受限）——归因于"美国 F"节点出口 `85.239.239.236/237` 在 Google IP 库判为法国（与 Google 同意页 loc=FR 吻合）；实测 `美国 G`(204.13.155.100 LA)、`美国 A`、`日本 A`(104.28.243.105 CF) 三节点 PASS。处置：Proxy 组暂钉美国 G（当前已可用，store-selected 持久），并在订阅级 Merge `mwwvhzLycUDG.yaml` prepend-rules 顶部钉死 `cloudcode-pa / daily-cloudcode-pa.googleapis.com → 美国 G`，**待用户重启内核生效**（届时 Proxy 组可自由切回低延迟节点）；ruby YAML 校验通过。magpie 侧：codex/grok/zcode 自动检出，antigravity 由 `magpie accounts import antigravity ~/.gemini/jetski-standalone-oauth-token --yes` 复用 CLI 凭证（ac2 zhts2011 小号，Google 有外用封号风险提示，用户接受）；antigravity 目录需 `magpie provider models antigravity` 从 Google 实时拉取（models.dev 精选缺 3.8）；此前曾把 antigravity/opencode/grok 三个 agent 接管后又按用户要求全部 `default` 还原——**本机各 app 保持原生直连，仅 DSH 经 magpie 取订阅**。
- 2026-11-06（Magpie 红点与对话框缺模型排障）· 两症状同根因，均非 Magpie 网关健康问题（3425 实测免鉴权、chat 正常、模型列表完好）。①红点＝`settings.yaml` 声明 `apiKeyEnv: MAGPIE_GATEWAY_KEY` 而该引用解析不到（`ModelsSection.tsx` `credentialMissing` 分支）；②对话框缺模型＝`llm-pi-ai/adapter.ts:295-304`：`resolveApiKey` 抛 `MISSING_CREDENTIAL` → `listModels` 返回空数组 → `buildModelCatalog` 按 `models.length>0` 过滤整组。**自定义声明路由必须能解析凭据引用，对话框才会出现它的模型。**深层事故：`~/Developer/agent/bin/dsh-grok-token-sync` 旧实现按物理行替换 `GROK_BUILD_ACCESS_TOKEN`，而 credentials-local 把长 JWT 写成多行折叠双引号标量（30–42 行），替换后留下孤立续行 → 整份 `~/.dsh/.credentials.yaml` 非法 → 用户 UI 保存 key 被 `credentials/set` 拒绝（BAD_INDENT line 31）、describe 全挂。处置：删 31–42 孤立块（备份 `.credentials.yaml.bak-20261106`，第 30 行新 token 914 字符完好）；重写 `sync_credentials` 为标量范围感知替换（双/单引号逐字符扫描至闭合、块标量按缩进消费、未闭合即 bail 不写、temp+os.replace 原子写、权限保留），6 例单测绿（`.scratch/test_grok_sync.py`）；向 `refs` 插入 `MAGPIE_GATEWAY_KEY: local`（网关不强制鉴权，占位值仅为可解析；Magpie 若日后启用网关密钥需换真实值），JS yaml 复验 0 错误、宿主日志无 credentials 报错。**教训：外部工具改写 credentials-local 维护的 YAML 必须按标量范围替换，严禁单行文本替换。**另记：cordis.patch.yml 的 `magpie`（anthropic-messages、Bearer 头、待重启生效）与 settings.yaml 的 `magpie`（openai-completions、MAGPIE_GATEWAY_KEY）**同 id 重叠**，重启生效后将由 patch 覆盖注册，二者应择一清理，避免下一个排障谜题。补充定性：`dsh-grok-token-sync` 为用户手搓的自有工具（目的：DSH 借用 Grok OAuth 的 token 保鲜），与 Magpie 无关。Magpie 双卡片设计核实：DSH provider 条目 1:1 绑协议（单 `api:` 字段 + 路由 id 唯一），注册按网关 `native_endpoints` 分组——11 个 antigravity 走 openai-completions、16 个 codex/grok 走 openai-responses；实测交叉调用两端点均 200（网关双向适配，响应可见 `chatcmpl-resp_` 转换痕迹），物理上可合并为单路由，但非原生端点要过一层协议转换、保真度存疑，建议保持两条，界面歧义可改 displayName 消解。
- 2026-11-06（Magpie 双卡片改名与防回收）· 按用户要求删净 cordis.patch.yml 的 magpie/magpie-responses 双镜像块（备份 `cordis.patch.yml.bak-20261106`），settings.yaml 改名 magpie-gemini（11 completions）与 magpie-gpt/grok（16 responses；id 为合法键名 `magpie-gpt-grok`，斜杠不能进 id）。**重大发现：删 patch 块触发了 magpie 的 reconcile——它认定「用户不再用 magpie 路由」，两次（10:21:39、10:27）把 settings.yaml 整个清成 `{}`**（magpie 二进制串：“magpie no longer gives dsh: a session there fails with no such configured model”）。解法：从备份重建并剥离 magpie 归属标记（`# magpie: points at magpie's local gateway...` 注释行 + 旧 id magpie/magpie-responses），条目转为纯用户所有，60 秒观察未再被回收（27 模型全在）。重建脚本 `.scratch/rebuild_dsh_settings.py`（幂等可重放）。知会：老会话若钉在旧 id magpie 会回落默认，需重选；今后若在 magpie GUI 重新接管 DSH，magpie 只会写它自己的旧命名两条，届时删掉用户自有这两条以免三卡并存。`MAGPIE_GATEWAY_KEY: local` 凭据保留，红点应转绿。
- 2026-11-06（验收 09:11）· DERP 排除已生效并实测。生效路径：夜间未手动干预，运行时 `inet4-route-exclude-address` 由 5 → 11 条（`route -n get 103.6.84.152` 转为 `en0`），推断由订阅 `option.update_interval: 1440` 的定时刷新重渲染触发；再次确认「重启内核」不重渲染、只有「更新/编辑保存订阅」才重渲染。机制验证三件套：mihomo `GET /connections` 60 条活动连接中命中 DERP 网段 **0 条**；`new contact via=derp` 由昨夜 329 次/小时降至 11 次/20 分钟（约 20 倍）；`CreateEndpoint error …:8443 connection was refused` 近 20 分钟 **0 次**；`MappingVariesByDestIP` 回到 false，观测公网地址 `58.250.132.162:54246`（即 tailscaled 真实 NAT 映射，端口漂移问题消失）。但延迟未降：`tailscale netcheck` hkg 207.9ms、lax 166ms，`tailscale ping 100.95.45.42` 仍 `via DERP(hkg)` 423–466ms、`direct connection not established`。根因转为运营商国际出口：`traceroute 103.6.84.152` 前 4 跳均为广东电信（172.31.20.1 → 172.31.200.3 → 58.250.132.161 → 120.80.145.29，3–5ms），第 6 跳进入 219.158.6.245（联通 169 国际骨干，34ms），说明广东电信到香港 DERP 走的是绕行国际出口，纯网络路径就要 ~200ms，与本机代理无关。09:11 时段手机大概率已离开家用 WiFi，蜂窝 CGNAT 下打洞失败属预期；Mac 无公网 IPv6（`en0` 仅 fe80 链路本地，Clash `ipv6: false`），故 IPv6 直连路径也不可用。后续可选根治：①手机回家用 WiFi 复验 LAN direct（配置障碍已清）；②国内 VPS 自建 DERP（预期中继 RTT 降到数十 ms）；③向电信开通并转发 IPv6（两端公网 v6 时打洞成功率最高），需同时放开 Clash `ipv6` 与 TUN v6 路由。
- 2026-11-06 · Threadflow 看板明细无法收起修复：根因是 `Card` 点击只会 `setSelected(thread.id)`（再点同卡值不变、Detail 常驻展开），且 Detail 头部无关闭入口。改为点击已选卡片 toggle 取消选中，Detail 标题行新增「收起」按钮（`onClose: () => setSelected(null)`）；client.js 内联 en/zh 词典与 locale/*.json 同步补 `collapse`／`collapseHelp`。`node --check` 通过、插件回归 50/50 绿。生效核对：插件经 `~/.dsh/profiles/web/node_modules/@local/threadflow` 软链由 Host 从磁盘实时 serve，组合行 rev 已更新为 fc5e26e7b42b、旧/伪造 rev 返回 404，serve 的 bundle 内三处修改齐全；未动 host 端 index.js 与主力进程，浏览器刷新看板页即加载新 client（bundle 头为 immutable 一年，但按 rev 分 key，刷新拿到新 rev URL）。界面交互效果待用户现场刷新确认。
- 2026-11-06（Threadflow 续）· 按用户建议把明细从内联展开改为居中浮框：新增 `Overlay`（position:fixed 遮罩 + `role=dialog` + 内部滚动，`.tf-detail` 在浮层内 max-height 限高），收起途径=点遮罩（mousedown 且 target===currentTarget 才关，避免面板内选择文字拖出误关）、Esc（焦点在 INPUT/TEXTAREA/SELECT 时不触发）、「收起」按钮；已选卡片 toggle 保留为兜底（threadMissing 空态时仍可取消）。移除 Detail 的 scrollIntoView。`collapseHelp` 文案改为提示点外部/Esc。50 项回归绿、`node --check` 绿；serve 实测索引行 rev 随内容每次重算（单插件行 fce1ffa0f640，伪造旧 rev 404），bundle 含 Overlay/closeDetail/tf-overlay 全套；README 同名小节已更新。待用户刷新页面现场验收浮框视觉。
- 2026-11-06（Threadflow 再续）· 按用户反馈继续改 UI：①删除旧内联占位框（selectThread/threadMissing 不再渲染，effect 自动清失效选中）；②同列 ≥2 卡默认折叠成牌堆（`.tf-deck` 伪元素露层 + 右上张数角标，顶卡可点直弹浮框，Card onClick 加 stopPropagation），点牌堆或列头数字按钮（`aria-expanded`）展开为 `.tf-fan` 横向卡排，收起走列头；③左右滑动评估：触控板/触摸原生 overflow-x+snap；鼠标纵滚轮因 React 17+ wheel passive 无法 preventDefault，改 `Fan` 组件 ref 上挂非 passive 监听换算 scrollLeft，且边缘不吞事件保留链式滚动；鼠标单键拖拽与点击难区分，按用户"太难就 pass"暂缓。词典补 deckExpand/deckCollapse（内联+JSON 双份）。注意：本轮首次 CSS/en 词典两处 edit 块格式错误未执行，已按锚点重放并用 grep 标记复审齐全。`node --check` 绿、回归 50/50 绿；serve 实测新 rev=b3cc12941734 bundle 含 tf-deck/Fan/deckExpand。视觉效果待用户刷新验收。
- 2026-11-06 · Threadflow 参考用户叠图示例再次调整：去除底部两条伪元素与角标，改为主卡后方最多两张真实标题预览错位旋转露边（不可交互、aria-hidden），右侧独立「› 展开 N」按钮；展开后列头显示「收起卡片」，主卡继续直接打开详情。列最小宽度统一 300px，为主卡与侧边按钮留空间；同步中英文词典并修正此前 JSON 的旧 collapseHelp 文案。语法检查及现有 50 项 Node 回归通过；这些测试不覆盖视觉，尚未浏览器现场验收。本轮未改 Host 或重启服务。
- 2026-11-06 · Threadflow 用户现场发现 hover 透视与切卡缺失：显式覆盖 `.tf-card:hover:not(:disabled)` 保持 base 实色底，仅用边框阴影反馈；Deck 新增上一张/下一张循环切换及当前位置计数，按 id 保存当前卡。主卡单击延迟350ms打开详情、双击取消计时并展开卡组；切卡卸载清计时，键盘激活即时打开。新增 tests/client-deck.test.js 4项（单双击互斥、键盘/卸载、左右切换/重排、hover样式契约）均通过及语法通过，未重复运行未变的后端50项。调用复盘工具确认此前语法/后端测试不能证明UI视觉。当前桌面停留会话界面，未刷新/操作看板做现场验收；不宣称已验证悬停截图。
- 2026-11-06 · Threadflow 卡片固定尺寸：用户反馈切卡时卡面忽大忽小。`.tf-card` 改固定 320px 高 + 六行定轨 grid（标题3行/状态/问题4行/来源2行/工单/时间），`-webkit-line-clamp` 截断长文本，溢出 hidden，问题/来源行无条件占位；去掉 deck 的 min-height:220px 残留。完整内容仍在浮框详情查看。补第5项交互测试（固定高度+行夹契约）。语法绿、全量 55 项测试绿；serve 实测新 rev=f55d5eff4597 bundle 含全部改动。视觉效果待用户刷新确认。
- 2026-11-06 · Threadflow 切卡动画：点「下一张」旧卡向左滑出并淡出消融（旋转-4deg，ease-in .24s），新卡从右侧滑入（ease-out .24s）；「上一张」反向。实现为 Deck 内 transition 状态+旧卡 ghost 残影（absolute 覆盖、pointer-events:none、aria-hidden），260ms 定时清除；支持 `prefers-reduced-motion` 直接关动画。CSS 因前卡外包 `.tf-deck-anim` 同步调整选择器（ghost 也保阴影）。测试台 hooks 升级为多槽位（per-render 重置），新增2项测试（出/入场方向与 ghost 生命周期、keyframes 与减弱动效契约）；全量 57 项绿、语法绿；serve 新 rev=ebe09f633dc2 含全部改动。动画观感待用户刷新确认。
- 2026-11-06 · Threadflow 切卡方向反转：用户反馈箭头方向与动效感官相反。确认是内容流惯例（轮播：next=内容左移）与直接操纵直觉（箭头=把当前卡往该方向拨开）的模型差异；牌堆视觉下采用后者。改为点「›」旧卡向右拨开离场（tf-out-right）、「‹」向左（tf-out-left），新卡不再横穿，统一从牌堆原位前移浮现（tf-in-forward：translateY(8px)+scale(.96)→归位，.22s ease-out），消除两卡相向穿越。测试断言同步反转（out-right/out-left + in-forward），57 项绿、语法绿；serve 实测 bundle 含 tf-in-forward、旧 tf-in-right/left 已清零。方向感待用户刷新确认。
- 2026-11-06 · 会话收藏 v0.5.0：面板滚动记忆、当前会话行标记、标题栏最左返回按钮（回钩箭头），以及插件侧自动定位（程序化点宿主准星按钮，补丁丢失则静默降级）。宿主 WorkspaceBrowser auto-reveal 尝试按用户"稳定优先"要求全撤回（jsdom 无 CSS 全局曾打红 24 测试）；顺手对齐 11-04 漏改的 reveal 测试断言，ui-workspace 471/471 绿。serve rev=6c5be9558a38 已含新代码，视觉待用户刷新确认。[明细](local-ledger/session-favorites.md#v0-5-0)
- 2026-11-06（Threadflow 角色模型绑定）· 按用户决定：评估与工单执行两端先都钉 `top-zjy/deepseek-v4-pro-0813`，随时可改且只影响新开会话；绑定不可用时留人工改回可用模型的口子。实现：新增 `models.js`（`provider/model` 规范化、`models.json` 运行时覆盖层、`llm.listProviders/listModels/resolveModelInfo` 校验、30s 模型目录缓存、旧会话迁移）；`index.js` 的 `ensure()` 统一「会话已绑定模型 → 当前角色绑定 → DSH 默认」，create/resume 前校验，成功后把模型持久化为线程 `sessionModel` 与工单 `sessionModel`，每次 attempt 记录 `model`；`set_model`/`rebind_session` 仅本机看板人工可调，`rebind_session` 对活 Agent 先 dispose 再 resume，其他入口持有的会话显式拒绝；不可用时显式失败（含角色与路由），线程/工单留 `modelError` 并在看板给「重绑本会话模型」按钮，不静默回落。API：GET 增 `models`（绑定/来源/默认/目录），build=0.2.3-models；`node --test` 72 项绿（新增 10 项 models、2 项 client）。生效：经插件管理器对 `include:threadflow` 关/开后 3080 GET 返回新 build；历史 7 个会话（4 线程+3 工单）迁移为当时的 DSH 默认 `openai-codex/gpt-6-astra`，续跑路由与旧行为一致；实测非法模型被拒并给出可选列表、follow-default 与恢复绑定往返成功、关闭线程重绑被拒，models.json 已写入两端钉值。未发起真实模型回合，未改全局默认；浏览器刷新后「模型」区与重绑按钮可见。证据：`/Users/zjy/Developer/agent/dsh/plugins/threadflow/models.js`、`index.js`、`store.js`、`client.js`、`cordis.patch.yml`、`tests/models.test.js`。
- 2026-11-06 · 模型额度插件由 grok-quota 升级为通用 model-quota v0.2.0：多模型自适应，新增 Magpie Gemini（本地直读 `~/.config/magpie/quotas.json` 提取 Antigravity Google AI Pro 的 5小时与7天窗口配额），保留 Grok 周限额与兼容路由。输入栏 order 14，6/6 单测绿、live slot 与 HTTP 接口已实测生效。[明细](local-ledger/model-quota.md#v0-2-0)
- 2026-11-06 · model-quota 数据显示口径调整：用户反馈 Gemini 配额弹窗中显示的 12.3%、29.2%（已用量）改成剩余的值。`magpie.js` 的 `formatWindow` 计算并下发 `remainingPercent`（100 - used），`client.js` 对应更新为展示剩余百分比（86.1%、70.4%、100%）。单元测试更新并全量通过，实时接口已验证。
- 2026-11-06 · model-quota 修复 Magpie 下 Grok 模型被误判为 Gemini：DSH 中多模型共用 `magpie-gemini` 路由（包含 `grok/grok-4.7` 与 `antigravity/gemini-3.8-flash`）。新增 `resolveQuotaTarget(provider, model)` 细粒度判决逻辑：模型名包含 `grok` 时精准归入 Grok 目标，入口展示「周限额」并拉取 Grok 周池配额；仅在模型为 gemini/antigravity 时展示「Gemini 额度」。切模型时自动收起面板并清空旧视图，单元测试 8/8 全绿。
- 2026-11-06 · 会话收藏 v0.6.0：收藏列表支持拖拽上下排序，脱离时间排序。每行增 `⠿` 手柄，垂直拖动带高亮指示线松手重排，水平向右拖仍为移出收藏；Host 增 `order: string[]` 字段并支持 `reorder` 多端同步；快速切换器同步遵循关注顺序。[明细](local-ledger/session-favorites.md#v0-6-0)
