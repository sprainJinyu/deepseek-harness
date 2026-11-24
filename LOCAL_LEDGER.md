# LOCAL_LEDGER — 本机 dsh 运维台账（L0 路由层）

> **分层**：L0 = 本文件（路由）· L1 = `local-ledger/<主题>.md`（正文）· L2 = `local-ledger/archive/<月>/`（已闭环归档 + 时间流水）。
> **读法**：首读只读本文件。命中主题再进对应 L1；考古走 L2 或 `rg -l "<关键词>" local-ledger/`。
> **预算**：L0 ≤ 8 KB；L1 每篇 ≤ 24 KB（证据密集型 ≤ 40 KB）；L2 无上限但每条只留 1 行摘要 + 原文。
> **校验**：`node local-ledger/check.mjs`（预算 + 链接锚点）。
> **写入规则**见文末，追加前先过一遍四问。

## 1. 本机入口

- 源码与 CLI：本仓库是个人 fork，入口 `/opt/homebrew/bin/dsh`，由 mise 的 Node 24 运行。
- Web：launchd `com.deepseek.dsh-web`（`~/Library/LaunchAgents/com.deepseek.dsh-web.plist`），入口 `~/.local/bin/dsh-web-service`，本地端口 3080；手机链路前叠 Caddy 网关（`agent/dsh-gateway`，127.0.0.1:3081，zstd + immutable）。
- 桌面：`/Applications/DeepSeek Harness.app`，原生 WKWebView 加载本机 Web 服务。
- 日志与会话：`~/logs/dsh/dsh-web.log`、`~/.dsh/sessions/`（会话格式历史更正见 [归档](local-ledger/archive/2026-10/service-incidents.md#oct26-followup)）。
- 运行拓扑 · 构建配方 · 排障 · 上游缺陷索引：[runtime-and-build.md](local-ledger/runtime-and-build.md#runtime)。
- 插件现状：web profile 以 link 装入 13 个 `@local/*`，明细散在各主题 L1 的「当前状态」。

## 2. 进行中 / 待核

- Threadflow V2（0.1.0）**未在真实线程上验收**：只做了 typecheck/build + 264 项测试 + 隔离 workbench。见 [threadflow.md](local-ledger/threadflow.md#status)。
- 手机链路**已改公网域名直连**（`dsh.zjinyu.top:8444`，广州节点 Caddy + 通配证书），Tailscale 仅作回源；同域另挂自建 Alma 中继 `relay.zjinyu.top:8445`。真机配对未复验。见 [mobile-access.md](local-ledger/mobile-access.md#d1119-02)。
- 调查工作台源码已到 **0.5.0**，台账只记到 0.4.0，缺一条记录。
- `dsh-root` 构建缺类型入口、dock 分支 WIP 类型错误：见 [构建已知坑](local-ledger/runtime-and-build.md#build)。
- `output-guard` 仍是「默认观察」档，重复输出的自动停机策略没有定论。
- 会话 `7277320f` 整轮中止：插件 0.5.1 已收紧 `investigation_update` 参数 schema 并热重载（24/24 测试 + 网关探针通过），仍缺「新 schema 已发给模型」的实证；pi-ai 侧对参数语法错依旧无重试。见 [明细](local-ledger/investigation.md#d1117-01)。

## 3. 主题目录

| 主题 | 文件 | 现状一句话 | 规模 |
| --- | --- | --- | --- |
| 运行 / 构建 / 排障 | [runtime-and-build.md](local-ledger/runtime-and-build.md) | 拓扑、构建配方、上游缺陷 | 6.6K |
| 版本升级 | [upgrades.md](local-ledger/upgrades.md) | v0.2.2-rc.3；10 月已归档 | 7.5K |
| Threadflow 看板 | [threadflow.md](local-ledger/threadflow.md) | V2 0.1.0 在用，未真机验收 | 11.8K |
| 调查工作台 | [investigation.md](local-ledger/investigation.md) | 0.5.0 已装，台账缺 0.5.0 | 5.6K |
| 模型额度 | [model-quota.md](local-ledger/model-quota.md) | v0.3.1 走 Magpie 网关实时读取 | 7.4K |
| Grok 周限额 | [grok-quota.md](local-ledger/grok-quota.md) | 入口在模型选择器旁 | 2.1K |
| 模型提供方 | [model-providers.md](local-ledger/model-providers.md) | 只剩 magpie-local；会回写配置 | 6.2K |
| 会话与 UI | [session-ui.md](local-ledger/session-ui.md) | Markdown 增强、窄屏折叠、就地改名 | 12.3K |
| 会话收藏 | [session-favorites.md](local-ledger/session-favorites.md) | v0.6.1 拖拽排序；旧版已归档 | 9.4K |
| 移动端 / 远程 | [mobile-access.md](local-ledger/mobile-access.md) | 广州 DERP 替代 hkg；蜂窝吞吐未闭环 | 24.1K |
| 服务与会话故障 | [service-incidents.md](local-ledger/service-incidents.md) | 近期事故根因；9/10 月已归档 | 12.2K |
| 输出保护 | [output-guard.md](local-ledger/output-guard.md) | 观察模式，退化拦截 | 13.0K |
| 选区修正 | [selection-guard.md](local-ledger/selection-guard.md) | 0.1.0 已装，双击越界已修 | 2.1K |
| 视觉风格 | [style-switcher.md](local-ledger/style-switcher.md) | 五风格；刷新丢皮已修 | 5.8K |
| 建筑 3D | [landmarks-3d.md](local-ledger/landmarks-3d.md) | 侧栏入口 + 四建筑 | 7.5K |
| 用量统计 | [usage-stats.md](local-ledger/usage-stats.md) | v0.1.4，token/成本/预算 + CPU | 11.0K |
| 归档保留 | [archive-retention.md](local-ledger/archive-retention.md) | 审批门控，Host 可热重载 | 9.3K |
| Archify | [archify.md](local-ledger/archify.md) | 1.1.0 已装，冒烟通过 | 2.0K |
| Attention Hub | [attention-hub.md](local-ledger/attention-hub.md) | 只读 `/attention-sessions`，灵动岛计数 | 3.1K |
| dev-playbook 接入 | [dev-playbook-integration.md](local-ledger/dev-playbook-integration.md) | 委派入口收敛 + 业务会话复盘 | 11.9K |

时间流水（哪天发生了什么）：[2026-11](local-ledger/archive/2026-11/timeline.md) · [2026-10](local-ledger/archive/2026-10/timeline.md) · [2026-09](local-ledger/archive/2026-09/timeline.md)

## 4. 写入规则（四问，5 秒判定）

1. **已闭环了吗？** 没闭环 → 写进对应 L1 的「待办 / 未闭环」，不要只写流水。
2. **有同主题文件吗？** 有 → 续写在该文件末尾（新条目 → 顶部状态块同批修正）；没有 → 新建 `local-ledger/<主题>.md`，并在第 3 节目录登记一行、更新规模。
3. **正文超过 3 行吗？** 超过 → 正文只进 L1，当日流水留 1 行指针；不超过 3 行 → 进 L1，同时补 1 行时间流水。
4. **闭环且超 30 天 / 已被后继版本取代？** → 原文下沉 `archive/<YYYY-MM>/<主题>.md`，源文件只留「历史明细（已归档）」一行。

补充：**一条记录只有一个正文位置**，禁止 L0 与 L1 双写；L0 只写指针和状态。每次追加后跑 `node local-ledger/check.mjs`。

<a id="structure"></a>

## 5. 构件

- 分层设计说明与迁移记录：[archive/2026-11/timeline.md](local-ledger/archive/2026-11/timeline.md) 的 2026-11-17 条目。
- 校验脚本：`local-ledger/check.mjs`（不依赖上游 `package.json`，避免合并冲突）。

- 2026-11-17 · 修复 Threadflow 首页“点击无反应”交互：标题/卡片空白直达明细，单工单节点直达执行，复核/待办直达处理，并行阶段原位展开。类型检查/构建及49项测试通过，合成浏览器四类入口通过；未重启服务或提交真实业务操作。详见 [首页说明](/Users/zjy/Developer/agent/dsh/plugins/threadflow-v2/docs/LIVE_DESK.md)。

- 2026-11-17 · Threadflow 详情主导航改为“本条线索下一步”，跨线索入口降为次要菜单；成果/执行页新增按显式依赖生成的工单承接导航、末端复核入口。类型检查/构建与54项相关测试通过；合成浏览器 A→B→本条复核通过，无业务提交，未重启服务。见 [交互设计实施记录](/Users/zjy/Developer/agent/dsh/plugins/threadflow-v2/docs/INTERACTION_CONTINUITY_DESIGN.md)。

- 2026-11-17 · Threadflow 执行会话打开适配修复：按钮先刷新宿主会话目录，捕获同步/异步错误并保留原始原因。截图对应两份会话文件存在；原始错误被旧通用提示隐藏，尚未唯一确定。类型检查/构建及46项相关测试通过，真实桌面跳转待确认；未重启服务。详见 [对接说明](/Users/zjy/Developer/agent/dsh/plugins/threadflow-v2/docs/FLEET_INTEGRATION.md)。

- 2026-11-17 · 按用户要求，Threadflow 后续新建评估/执行会话固定 cwd=/Users/zjy/Developer/personal/dev-playbook/agents/test-troubleshooting；executor 显式传入，SDK 默认兜底。恢复旧会话保留原归属，不迁移历史文件。类型检查/构建与针对性 SDK/执行器/工作区测试通过，未重载宿主后端；新配置须插件重新加载后生效。见 [对接说明](/Users/zjy/Developer/agent/dsh/plugins/threadflow-v2/docs/FLEET_INTEGRATION.md)。
