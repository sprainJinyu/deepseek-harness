# 归档保留插件

[返回本机 dsh 台账](../LOCAL_LEDGER.md)

以下为本机台账记录。日期、命令、结论与验证状态保留记录当时的语境。

<a id="initial"></a>

## 2026-11-03（归档保留插件自研落地：@local/dsh-archive-retention，已装入 web profile）
- 需求：会话归档满 90 天后物理删除，且归档后不占左侧会话位。参考社区 `@linxin666/dsh-session-archive` + `@estelle-ge/dsh-plugin-session-cleaner`，本机自研一个替代二者。
- 源码事实核查（0.2.1-rc.5）：
  - **侧栏不占位是宿主原生**：`client/ui-workspace/src/client/stores.ts` 视图 store `archivedFilter:'default'`（持久化在浏览器 `dsh.workspace.view.v5`），`tree.ts:226` 起 `sessionVisible` 在 default 下隐藏归档行、搜索同样过滤。⇒ 不需要 session-cleaner 类插件，也不必为隐藏写客户端代码（按浏览器各存一份偏好，是唯一的"例外来源"）。
  - **归档没有时间戳**：`workspace/src/index.ts` `archivedSessionIds` 只是 id 数组（registry-global，落 `~/.dsh/storages/workspace.json` 的 global 段），`ArchiveSessionOptions` 仅 `stopActivity`。⇒ 想要"归档 N 天后"必须自持时钟。
  - **宿主没有任何删除会话的服务**：`sessionPersistence` 仅 create/open/flush/stat/list；全库 grep `deleteSession|removeSession` 只命中 session-query-sqlite 私有索引清理。⇒ 物理删除只能自己动目录。
  - 删除后索引自愈：`session-query-sqlite/src/index.ts:456` 按持久层观察结果对消失会话执行 `_deleteSession('persisted', id)`，无需插件清索引。投影缓存 `~/.dsh/storages/session_projcache/sessions/<id>.json` 是 fold 捷径非权威，可直接删文件。
  - 会话目录：`~/.dsh/sessions/<projectKey>--/<sessionId>/`（`session.lock` + `session.v*.jsonl.zstd`），`sessionDir = root/projectDir(cwd)/encodeSegment(id)`（`session-persistence-jsonl/src/format.ts:199,254,267`）。本机 47 个归档实测 `encodeSegment` 全为恒等；插件按"扫 root 找同名子目录"定位，不复制 projectKey 算法（对上游命名改动更耐操）。
- 设计：观察时刻作归档时间（观察 ≥ 真实归档 ⇒ 只会推迟删除、永不提前）；到期判定 + 四道守卫（protected / `ctx.sessions|agents` 活跃 / 复用 `workspace/session-activity` waterfall 问仍在跑的工作 / 目录内文件 mtime 在 `quietDays` 内）；purge = `rm -rf` 目录 + 删 projcache 文件 + `unarchiveSession` 结算；trash = 移到 `~/.dsh/archive-retention/trash/`。状态 `~/.dsh/archive-retention/state.json`（tmp+rename 原子写，坏文件移开重建，永不阻断启动）。命令 `/archive-retention`：status｜sweep [--dry-run]｜backfill [apply]｜keep｜unkeep｜history。
- 踩坑（可复用）：
  - **link 安装的 bundle，`import '@deepseek-ai/*'` 按源码真实路径解析**（同 ops-dispatch 教训）：须在插件目录建 `node_modules/@deepseek-ai/schemastery -> <checkout>/vendor/schemastery`；`install_bundle` 不会替 link 源目录装依赖。
  - **schemastery ≠ zod**：无 `.parse`、无 `z.enum`。校验走 Standard Schema `schema['~standard'].validate(v)`；枚举写 `z.union([z.const('purge'), z.const('trash')])`；`z.natural()` 允许 0。Loader 判"原生 config schema"看 `Symbol.for('schemastery')===true`（`boot/app-boot/src/config-schema/native.ts:13`），所以 Config 必须用 schemastery 而非 npm zod。
  - **未 inject 的服务取值是直接抛**（`cannot get property "configEditor" without inject`），`ctx.x?.()` 挡不住；可选依赖必须 try/catch 包住访问本身并给出不依赖它的回落。
  - sessions root 自动发现走 `configEditor.configuration()` 找 `session-persistence-jsonl` 行的 `config.root`；官方 bundle 默认就是 `!!js dshHomePath('sessions')`，所以回落 `<dshHome>/sessions` 是"照抄出厂值"而非猜测。
  - 本机 `node --test tests/`（目录形式）报 MODULE_NOT_FOUND，要指名具体测试文件。
- 验收：`install_bundle` → `application: applied`（warning 只有 ops-dispatch 那条既有 tool "dispatch" 冲突）；守护日志 `archive-retention: mounted: retentionDays=90 deleteMode=purge root=/Users/zjy/.dsh/sessions`，startup 扫描 `archived=46 tracked=46 observed=46 deleted=0 errors=0`（用户当轮正在连续归档，29→46→47）；state.json 落 46 条 observed 戳。引擎单测 16/16 绿（temp 目录+假守卫：到期/四守卫/dryRun/trash/purge 与 projcache+unarchive 次序/目录缺失结算/history 上限/坏状态文件/backfill/并发 sweep/encodeSegment）。真实数据非落盘预演 `backfill apply:false`：47 → 43 定位到目录、3 确无产物（归档集合历史残留，到期走 already-missing 结算）、1 未计时（安装后新归档，下次扫描补）。
- 现状影响：47 个既有归档从 11-03 起算 ⇒ 2027-02-01 才到期；`backfill apply` 取最后写入时间最早也仅 53 天 ⇒ 约 2026-12-10。**今天不会删任何会话**。
- 已知边界：不动 `~/.dsh/attachments`（内容寻址、跨会话共享）；`workspace.json` 里被删会话的 `sessionIds` 槽位保留（侧栏按摘要查找，不渲染，不影响取消归档复位）；父/子智能体会话各自独立计时，不连带删除。
- 待生效：`index.js` 后续把 root 探测日志改成 `via=` 标注（纯日志，行为无差异），Host 半区不换模块代际看不到——需重启守护；本次未重启（当前会话就活在 3080 上）。

<a id="approval"></a>

## 2026-11-03（archive-retention 改为审批门控 + 更正：Host 插件代码可热重载）
- 需求升级：到期内容**必须先经用户审批**，每周审一次，不批准不可删除。插件 v2 已按此实现（同目录 `dsh-plugins/archive-retention/`）。
- 状态机：`version 2`，新增 `pending`（待审队列）与 `approvals`（批准记录），到期不再直接删——**到期=提案**；只有"已批准 ∧ 已过保留期"的会话才在执行阶段删（审批不能绕过保留期，也不能预授权未来：未到期项上挂的批准会被丢弃，测试 `an approval cannot bypass the retention window or pre-authorise the future` 固化）。批准 `approvalWindowDays`（默认 30 天）内有效，过期自动退回队列（`report.expired`），不是静默消失。`reject`=保留并把时钟重置为现在（下个 `retentionDays` 周期再提）。`protected` 优先于批准：既不进队列，被强行批准也只记 `skipped:protected`。
- 默认安全性来自代码：`Config.requireApproval` 默认 `true`，配置行删掉/写错、状态文件损坏重建都只会变成"更晚或不删"，唯一绕过是显式写 `requireApproval: false`。
- v1→v2 迁移：`isState` 接受 `version:1`，**继承原有 stamps/protected/history**，补空 pending/approvals 后落盘为 v2（真机日志实证：`migrated the state document from version 1 to 2 (clock stamps kept, review queue empty)`）。
- 命令面：`status|review|approve <前缀>|approve all --yes|reject …|sweep [--dry-run]|backfill [apply]|keep|unkeep|history`。前缀命中多个直接报错列候选，不猜删除目标；`all` 必须显式 `--yes`；`approve` 同轮立刻跑一轮扫描，批准即见结果（跳过项保留批准待下次重试）。
- **重要更正（推翻本台账既有说法）**：Host 半区插件代码**不需要重启守护**即生效——`@deepseek-ai/dsh-hmr`（web profile 已装，`include:hmr` status schema）用 chokidar 监听插件模块根目录与 profile 配置，做 "Serialized plugin-code and configuration reloads"（`packages/boot/hmr/src/index.ts:1,26`，事件 `hmr/reload`，并会 dispose 旧实例）。实测：保存 `index.js` / `cordis.patch.yml` 后日志直接出现 v2 的 `mounted: requireApproval=true …` 两行，state.json 升到 v2，全程未重启（10:05 装入的 v1 与 10:23/10:27 两次改动各触发一次 remount）。此前"link 安装改代码要 `launchctl kickstart` 才生效"的记法应限定为"守护未装/未挂 hmr 时"。副作用：每次 remount 会重跑 `initialDelaySeconds` 后的启动扫描，幂等无害。
- `configEditor` 仍不可 inject：本机 profile `include:config-editor` 状态是 **absent**，加进 `inject` 会让整行因依赖不满足而失效；保持"不声明 + try/catch 回落 `<dshHome>/sessions`"，回落值与出厂 patch 的 `!!js dshHomePath('sessions')` 一致。挂载行现在打印 `root=… (via …)`。
- 验收：单测 **26/26 绿**（新增 10 条审批用例：不批准不删、批准即删且只删那一个、批准不绕过保留期、批准过期回队列、拒绝重置时钟、保护压过批准、live 跳过但批准保留、v1 迁移、dryRun 命名已批准集、取消归档清批准）；活体 `state.json`：`version 2 / stamps 47 / pending {} / lastSweep {trigger:startup, requireApproval:true, archived:47, tracked:47, pendingCount:0, deletedCount:0, errors:0}`。
- 每周审的落地：新增会话周期提醒 `schedule-a865fd8c…`（周一 10:00 Asia/Shanghai，下次 2026-11-09），到点我读 `state.json` + `workspace.json` 交叉核对后摊出清单，**删除只能由用户本人敲 approve 命令**（插件无自批准路径，我也没有）。
- 因审批门控带来的策略松绑：现在 `backfill apply` 风险很低（只改变**何时进入待审队列**，删除仍需批准），想让既有归档早点被审到可以直接回填。
