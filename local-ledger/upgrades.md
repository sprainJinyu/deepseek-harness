# 本机版本升级与补丁迁移

[返回本机 dsh 台账](../LOCAL_LEDGER.md)

以下为本机台账记录。日期、命令、结论与验证状态保留记录当时的语境。

<a id="alpha-1"></a>

## 2026-10-08（平滑升级至 v0.2.1-alpha.1 / 0.2.0 里程碑）
- 目标：将 dsh 升级至官方最新 v0.2.1-alpha.1（包含 0.2.0 里程碑全部新特性：Session Inspector 会话检查器、Schedule 任务计划器、模型下拉模糊搜索与吸顶分类、底层协议/流式解析优化等），同时无损保留本机 552KB 原生 Swift WKWebView 桌面端与 launchd 守护架构。
- 移植本地关键特性与补丁：
  1. `DesktopAttention`：保持桌面 Dock 栏未读计数标记与跳动（`packages/client/ui-layout/src/client/DesktopAttention.tsx`，在 `AppFrame.tsx` 挂载 `useSessionStatus`）。
  2. `ModelSelect` 按钮防失焦拦截：在 0.2.1 全新重构的模型搜索框组件中保留 `downInsideRef` 追踪与 `onBlur` 防御，彻底解决 WKWebView 下点击模型选项被 blur 吞掉无法切换的问题。
  3. `ModelDirectory` 异常兜底：保留 `selectModel` 的 `try...catch...finally` 守卫，避免因偶发 RPC 异常导致 `selecting` 状态永久死锁。
  4. `frontend-static` HTML 防缓存：在 `serveStatic` 对 HTML 响应追加 `cache-control: no-store`，确保插件 rev manifest 实时生效，防止 WebKit 客户端缓存旧模块。
  5. `session-persistence-jsonl` 解码切片调优：保留 `ZSTD_DECODE_YIELD_INTERVAL_MS = 10`（上游 issue #6978），防止大文件 zstd 解码长周期独占 Node.js 事件循环。
  6. `api-session-controller` 载入天花板：保留 `OPEN_CEILING_MS = 30_000`（上游 issue #7527），30 秒超时强行自愈 resync，彻底根治长会话 loading 悬挂。
- 验证矩阵：
  - `session-persistence-jsonl` 183/183 测试全部通过。
  - `ui-model-selection` 78/78 测试全部通过。
  - `ui-layout` 116/116 测试全部通过。
  - 动态 ESM import 探针全部通过。
  - 官方 0.2.0 桌面端为 ~300MB 重型 Electron，而本机原生 Swift WKWebView（552KB）架构提供瞬间启动、零冗余内存开销、`Cmd+Opt+T` 窗口置顶、窗口关闭后台 Agent 不中断等独有优势。0.2.0 全部 UI/内核能力完全由 Web/Host 服务驱动，原生薄壳架构完美兼容。

<a id="alpha-2"></a>

## 2026-10-13（平滑升级至 v0.2.1-alpha.2 并保留全部定制补丁）
- 目标：将源码主干平滑变基同步至官方最新 `v0.2.1-alpha.2`，获得思考过程机翻、Git Worktrees 插件、AGENTS.md 规范支持、working_directory 工具、独立字体字号控制、Agent Teams 直连通信及最新安全/稳定性修复；同时 100% 保持本地自研的全部原生能力。
- 变基与本地补丁保全：
  1. `DesktopAttention` 原生 macOS Dock 注意力体系（红色角标、会话等待弹跳）。
  2. `ModelSelect downInsideRef` WKWebView 点击防吞修复。
  3. `session-persistence-jsonl` 解码切片 10ms 调优。
  4. `api-session-controller` 30s open ceiling 兜底自愈。
  5. `frontend-static` HTML no-store 防缓存穿透。
  6. `cookieMaxAgeDays: 365` 手机端 365 天长效免密 Cookie。
  7. 清理因上游重构移动而残留的 11 个旧包目录，避免构建干扰。
  8. 联动更新 `~/.dsh/profiles/web`：软链本地最新的 `agent-team-profile` 0.2.1-alpha.2，解决旧版本 peerDependencies 兼容告警。
- 验证矩阵：
  - `tsc -b tsconfig.host.json`、`tsdown host`、`tsc -b tsconfig.client.json`、`tsdown client`、`dsh-web-frontend` 全链路构建成功。
  - `browser-auth.host.spec.ts` 8/8 单测全部通过。
  - 守护服务正常运行（PID 常驻），curl 本地 3080 及 Tailscale HTTPS 8443 返回 303 并签发精确 1 年 Cookie（Expires 2027-10-13）。
  - `dsh-qr` 输出二维码与链接正常。

<a id="oct14-cleanup"></a>

## 2026-10-14 升级残留三连修 + dsh 健康检查机制（Hermes 执行）
- 问题 1 `vision-link 报错`：核实后当前 boot 已无 vision-link 任何报错线（17:28 工作站对 src/index.js 的 WIP 已覆盖 settings.register 移除与 webServer 注入声明；`inject=['attachments','llm','settings']` + `typeof ctx.settings?.register === 'function'` 守卫在岗）。本次未改插件源码。
- 问题 2 `agent-team 禁用`：`~/.dsh/profiles/web/.plugin-manager/` 现仅剩 logs/，旧版本行元数据已清空；当前 boot 无 `disabling profile plugin row` 行。结论：升级遗留已闭环。
- 问题 3 `dsh-atomic-write 悬挂导入`（昨日 217 次 ERR_MODULE_NOT_FOUND 崩溃的源头）：
  - 根因：2026-10-13 清理残留旧包时把 `packages/util/atomic-write` 连带删除；但上游的 plugin-manager、llm-deepseek 等源码仍 import `@deepseek-ai/dsh-atomic-write`（上游靠私有 registry 提供，本机无）。
  - 修法：`git checkout e2c410ef84 -- packages/util/atomic-write` 从 0.2.1-alpha.2 发布提交恢复该包（小型 util 包：src + tests + 预编译 lib），再 `pnpm install --force --prefer-offline` 重链整树。不手改 import 以保持与 upstream 无冲突。
  - **Rebase 注意**：该包是本地 vendor 恢复；每次变基后跑 `pnpm install`，若上游重新内建该目录则删本地重复。
- 健康检查机制（一劳永逸的体检）：`my-little-hermes/scripts/dsh_health_check.py --cron`
  - 三查：①最近一次 boot 日志（插件禁用/vision-link 报错/条目激活失败）②vision-link settings API 守卫存在性 ③workspace 源码悬挂导入（按 workspace 包名集合 + node_modules 交集判定，tests/ 不告警）。
  - 有问题时经 `feishu_topic_send.py` 直发 Claude 回调 topic，同签名 12h 冷却；日志落 `~/logs/dsh/dsh-health.log`。
  - LaunchAgent：`~/Library/LaunchAgents/com.dsh-health-check.plist`（每日 08:10）。因 Hermes gateway 禁止 launchctl 注册，需在独立终端执行一次：
    `launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.dsh-health-check.plist`
- 已知噪音（非故障）：每 boot 的 `dsh-vision-link composeError/ExperimentalWarning` 历史线已随新 boot 清空；`--host 0.0.0.0 被拒` 是 10-13 夜间某次手动启动尝试，dsh 安全机制正常。
- 验证（2026-10-14 上午终验）：
  - `dsh plugin --profile web --version` 通过（昨日 217 次崩溃的调用路径，现返回 pnpm 版本号 exit 0）。
  - importer 级解析冒烟：plugin-manager 目录内 `import('@deepseek-ai/dsh-atomic-write')` → `withFileLock,writeFileAtomic`；office-to-pdf 目录内 `import('@deepseek-ai/libreoffice-kit')` → 正常导出（该包同属私有 registry 依赖，19 分钟全量 install 已一并恢复；注意校验要在依赖方目录做，仓根 node_modules 不提升这些包）。
  - `dsh_health_check.py --cron` 全项通过（exit 0）；扫描器三判定源：workspace 包名集合 / 仓根 node_modules / pnpm-lock 快照。

<a id="oct14-review"></a>

## 2026-10-14 收尾（Grok 复核后补完）
- 冒烟：`app-boot` 内 `import('@deepseek-ai/dsh-atomic-write')` 得到 `withFileLock,writeFileAtomic`；`office-to-pdf` 内 `import('@deepseek-ai/libreoffice-kit')` 得到 `createConverter` 等导出。两个包都在依赖方的 `node_modules` 和 `node_modules/.pnpm/node_modules/@deepseek-ai/`，仓根没有提升。
- 体检扫描改为只认工作区包名和 pnpm 已经链出的目录。lockfile 里有名字不再算已安装，避免再漏掉「lock 还在、目录被删」。`dsh_health_check.py --cron --no-notify` 退出码 0。
- LaunchAgent `com.dsh-health-check` 已 `launchctl bootstrap`，每日 08:10 跑，日志 `/tmp/dsh-health-check.log` 与 `~/logs/dsh/dsh-health.log`。
- `dsh plugin --profile web --version` 退出码 0。09:27 那次 boot 之后没有新的 vision-link / disabling 行。

<a id="rc-2"></a>

## 2026-10-19（平滑升级至 v0.2.1-rc.2 候选发布版并保留全部定制补丁）
- 目标：将源码主干平滑变基同步至官方最新 `v0.2.1-rc.2`（包含 rc.1、alpha.5、alpha.4、alpha.3 累计 990 个 commits），获得 DeepSeek-V4.1-Flash-1017 适配、DeepSeek 原生 Search/Fetch API、自定义插件市场索引源、UI 模型推理等级调整、敏感凭据自动脱敏、PTC Node In-Memory 内存持久执行、SDK Resume 等全部重磅特性；同时 100% 保持本地自研的全部原生能力。
- 变基与本地补丁保全：
  1. `DesktopAttention` 原生 macOS Dock 注意力体系（红色角标、会话等待弹跳）。
  2. `ModelSelect downInsideRef` WKWebView 点击防吞修复。
  3. `session-persistence-jsonl` 解码切片 10ms 调优。
  4. `api-session-controller` 30s open ceiling 兜底自愈。
  5. `frontend-static` HTML no-store 防缓存穿透。
  6. `cookieMaxAgeDays: 365` 手机端 365 天长效免密 Cookie。
  7. 上游已官方内建 `packages/util/atomic-write`，整树依赖平滑解析。
- 验证矩阵：
  - `git rebase dsh-v0.2.1-rc.2` 零冲突平滑变基。
  - `pnpm install` 27 秒快速完成。
  - `tsc host`、`tsdown host`、`tsc client`、`tsdown client`、`dsh-web-frontend` 全链路自编译成功。
  - `browser-auth.host.spec.ts` 10/10 单测全部通过。
  - `dsh_health_check.py --cron --no-notify` 全项体检通过（exit 0）。
  - 守护服务重启正常运行，curl 本地 3080 及 Tailscale HTTPS 8443 均返回 303 并签发精确 1 年 Cookie（Expires: 2027-10-19）。
  - `dsh-qr` 输出二维码与链接正常。

<a id="rc-3"></a>

## 2026-10-24（平滑升级至 v0.2.1-rc.3 并保留全部定制补丁）
- 目标：变基同步至官方 `v0.2.1-rc.3`（相对 rc.2 仅 6 个提交：DeepSeek API-key 路由跟随官方 `/models` 列表 #6944、导航栏入口自定义 #6247、导航/预设选择埋点 #6600）。上游 master 同期狂飙（rc.2 后已 1500+ commits、日均 200+，LiveShare 协作协议等大特性蓄势），维持"跟随 release、不追 master"策略。
- 升级前置整理：
  1. 补提交上次遗留未入库的台账记录（ops-dispatch 一节，独立 `docs(ledger)` 提交）。
  2. cua-macos 签名脚本 WIP（`build:native` 追加 `sign-native.sh` + `scripts/`）stash 保护、变基后原样恢复，未入库。
- 变基与本地补丁保全（7/7）：`DesktopAttention` / `ModelSelect downInsideRef` / zstd 解码切片 10ms / 30s open ceiling / `frontend-static` HTML no-store / `cookieMaxAgeDays: 365`（含 cordis.patch.yml 注入）/ atomic-write（上游内建）。`git rebase dsh-v0.2.1-rc.3` 零冲突。
- 验证矩阵：
  - `pnpm install` 22 秒完成。
  - `build:lib:host`（tsc + tsdown + desktop bundle）、`build:lib:client`、`dsh-web-frontend` 全链路自编译成功。
  - 产物级核验：`ZSTD_DECODE_YIELD_INTERVAL_MS = 10` 已进 persistence-jsonl lib；`OPEN_CEILING_MS` 已进 session-controller client bundle；frontend-static lib 含 `no-store`。
  - import 探针（在依赖方目录执行）：plugin-manager → atomic-write 得 `withFileLock,writeFileAtomic`；app-boot 59 exports；llm-deepseek ok。
  - `browser-auth.host.spec.ts` 10/10 全绿。
  - `dsh_health_check.py --cron --no-notify` 体检干净（exit 0）。
  - 空闲判据（3 分钟 0 journal 写入 + 0 外部 ESTABLISHED）通过后 kickstart 重启守护；本次 boot 日志零 `disabling` / `ERR_MODULE_NOT_FOUND` / vision-link 报错线（注意：日志文件跨 boot 累积，扫描须先用最后一条 `dsh web:` token 行切出本次 boot 段，否则会把 alpha.1 时代的历史告警误判为现状）。
  - `dsh --version` = 0.2.1-rc.3；curl 本地 3080 与 Tailscale 8443 均返回 303 并签发 `Max-Age=31536000` 精确 1 年 Cookie（Expires 2027-10-24）。
  - `dsh plugin --profile web --version` exit 0（返回 pnpm 12.3.4，历史崩溃路径健康）；profile 4 行依赖全在位（agent-team-profile / ops-dispatch / vision-link 均 link 本地）。
- 踩坑（vitest 运行位置）：在包目录内 `pnpm exec vitest run tests/xxx.spec.ts` 报 "No test files found"（workspace include globs 以仓库根解析）；必须在仓库根执行 `pnpm exec vitest run packages/<域>/<包>/tests/xxx.spec.ts`。

<a id="rc-5"></a>

## 2026-11-02（平滑升级至 v0.2.1-rc.5 并保留全部定制补丁）
- 目标：变基同步至官方 `v0.2.1-rc.5`（相对 rc.3 合入 13 个提交，核心特性包括：修复 Web 端思考块/Reasoning Block 渲染与折叠 `#7484`、修复 ACP stdout 污染 `#7168`/`#7179`、修复 View Tab Tooltip 溢出提示 `#7183`/`#7342` 等）。
- 升级前置整理：
  1. 补提交上次遗留未入库的台账记录（session review 与故障记录，commit `26b771117b`）。
  2. cua-macos 签名脚本 WIP（`packages/experimental/cua-macos/scripts/`）stash 保护、变基后原样恢复，未入库。
- 变基与本地补丁保全（7/7 全部在位）：
  - `DesktopAttention`：ui-layout lib 验证通过
  - `ModelSelect downInsideRef`：保留
  - zstd 解码切片 10ms：`ZSTD_DECODE_YIELD_INTERVAL_MS = 10` 进 persistence-jsonl lib
  - 30s open ceiling：`OPEN_CEILING_MS = 30_000` 进 session-controller client bundle
  - `frontend-static` HTML no-store：`cache-control: no-store` 验证通过
  - `cookieMaxAgeDays: 365`：browser cookie 365 天持久化保持
  - atomic-write：上游内建
  - `git rebase dsh-v0.2.1-rc.5` 8 个提交零冲突变基。
- 验证矩阵：
  - `pnpm install` 2.5 秒完成。
  - Host 面：`tsc -b tsconfig.host.json --noCheck` + `tsdown host` 打包成功；`persistence-jsonl` lib 独立产物验证通过。
  - Client 面：`tsc -b tsconfig.client.json --noCheck --force` + `tsdown client` 全量 bundle 成功。
  - 单元测试：`vitest run packages/client/connection/tests/browser-auth.host.spec.ts` 10/10 全绿。
  - 健康体检：`dsh_health_check.py --cron --no-notify` 输出 `✅ dsh 体检干净`（exit 0）。
  - 空闲判据与平滑重启：经确认近 3 分钟 0 session 写入且无外部网络连接后，执行 `launchctl kickstart -k gui/$(id -u)/com.deepseek.dsh-web` 重启；主力进程平滑切至 PID 84813（CPU 0.4%，RSS 约 271MB）。
  - 版本与探针校验：`dsh --version` = 0.2.1-rc.5；HTTP 401 探针带 `cache-control: no-store`；`dsh-qr` 输出二维码与 1 年有效远程链接正常。

<a id="v0-2-2-rc-1"></a>

## 2026-11-06（平滑升级至 v0.2.2-rc.1 并全量守护本地定制特性与插件）
- 目标：合并官方最新大版本候选版 `dsh-v0.2.2-rc.1`（合入 7013 个提交，引擎要求升级至 Node >= 24.9.0），全量守护 17 项定制特性与插件。
- 升级前置整理与防灾快照：
  1. 快照分支：`backup/pre-upgrade-v0.2.2-rc.1`（commit `6355a6ba6d`）。
  2. 运行配置镜像：`~/.dsh.bak-20261106`（rsync 排除 node_modules 和 sessions）。
  3. 本地定制工作区变更固化提交（commit `b56210f8b1`）。
- 冲突解决与本地补丁保全：
  - 合并 `dsh-v0.2.2-rc.1`，无损解决 11 处文件冲突并保留本地增强：
    - `DesktopAttention` macOS Dock 徽标与关注通知
    - AlertBlock / MermaidBlock 渲染与样式
    - 会话行内双击重命名与工作区定位
    - frontend-static HTML no-store 缓存策略
    - 多语言字典（conversation / workspace）parity 对齐补齐
- 依赖与编译：
  - mise 环境锁定 Node 24（`v24.22.2`），`package.json` 引擎满足；
  - `pnpm install` 顺利完成全量 396 个 workspace 项目安装；
  - `pnpm build` 10/10 门禁全绿通过（native addon、Typert、host compiler、Host bundle、Desktop bundle、host aggregate check、client compiler、Client bundle、Web build、client aggregate check 全部 PASS）。
- 自动化测试回归：
  - UI 模块测试：`packages/client/ui-primitives/`、`packages/client/ui-layout/`、`packages/client/ui-workspace/` 共 107 个测试文件、2564 个用例 **100% 全绿**；
  - 核心业务插件 Threadflow：112/112 单测全绿；
  - 模型配额插件 Model Quota：8/8 单测全绿。
- 服务运行与端点探针：
  - `/opt/homebrew/bin/dsh` 包装器已对齐使用 Node 24 启动；
  - `launchctl kickstart -k gui/$(id -u)/com.deepseek.dsh-web` 重启顺利；
  - 探针验证：`dsh --version` = `0.2.2-rc.1`；
  - 接口验证：HTTP 3080 端口存活，`session-favorites/stars`、`model-quota`、`threadflow/api` 接口均正常响应；官方 API Key 加载 2 个模型成功。

<a id="v0-2-2-rc-3"></a>

## 2026-11-14（平滑升级至 v0.2.2-rc.3 并全量守护本地定制特性与插件生态）
- 目标：合并官方最新发布候选版 `dsh-v0.2.2-rc.3`（合入 12860 个提交，包含模型选择器思考等级控制、官网对话导入能力与底层性能调优），全量守护 17 项定制特性与插件生态。
- 升级前置整理与防灾快照：
  1. 固化本地未入库改动：CJK 括号折叠支持 `foldedBrackets` 与 ledger 更新（commit `4a3bf258ca`）。
  2. 安全备份分支：`backup/before-rc-3-upgrade`。
  3. 用户运行态与持久化镜像：`rsync -av --exclude="node_modules" --exclude=".git" /Users/zjy/.dsh/ /Users/zjy/.dsh.bak-20261113/`。
- 冲突解决与本地补丁保全：
  - 合并 `dsh-v0.2.2-rc.3`（commit `7fa1cc2c41`），平复 5 处关键文件冲突：
    - `packages/client/ui-primitives/src/index.ts`：同时导出本地 AlertBlock / MermaidBlock 与官方新增的 FenceCodeBlock / FenceMathBlock；
    - `packages/client/ui-primitives/src/markdown/render.tsx`：将 AlertBlock 与 MermaidBlock 挂载入官方新版 `MarkdownFenceSeat` 渲染管道；
    - `packages/client/ui-conversation/src/client/skeleton/ConversationSession.tsx`：保留 `CurrentTitleCrumb` 双击原地重命名特性，并合入官方 `renderFactorySlot`；
    - `packages/client/ui-workspace/src/client/rows/Rows.tsx`：保留 `onRenameCommit` 双击重命名逻辑与官方上下文菜单槽位；
    - `packages/client/ui-workspace/src/client/rows/WorkspaceBrowser.tsx`：串联 `onSessionRenameCommit` 与官方 `renderFactorySlot`。
- 依赖与生产构建：
  - mise 环境锁定 Node 24（`v24.22.2`）；
  - `mise exec -- pnpm install` 顺利拉取新依赖（包含新增的 `@deepseek-ai/libreoffice-kit-darwin-arm64@0.2.3`）；
  - `mise exec -- pnpm build`：10/10 门禁全绿通过（Native Addon、Typert、Host compiler、Host bundle、Desktop bundle、Host check、Client compiler、Client bundle、Web build、Client check 全部 PASS，耗时 94.61s，输出 499 client artifacts）。
- 自动化测试回归：
  - UI 模块测试：`packages/client/ui-primitives/` 共 90 个测试文件、2069/2069 项测试 **100% 全绿**（含 `alert.client.spec.tsx` 6/6、`mermaid.client.spec.tsx` 3/3）；
  - 核心业务插件 Threadflow：184/184 单测全绿；
  - 模型配额插件 Model Quota：10/10 单测全绿；
  - 多模态插件 Vision Link (v1.2.6)：27/27 测试全绿。
- 三方插件版本对齐与服务平滑生效：
  - 识别 `dsh-codex-subscription@3.2.5` 对 DSH 0.2.2-rc.3 的 peer 约束，执行 `dsh plugin --profile web add dsh-codex-subscription@3.2.15` 平滑升级；
  - `launchctl kickstart -k gui/$(id -u)/com.deepseek.dsh-web` 重启守护；
  - 探针验证：`dsh --version` = `0.2.2-rc.3`；HTTP 3080 端口存活；
  - 日志核验：`~/logs/dsh/dsh-web.log` 干净，所有插件（threadflow-v2、session-favorites、usage-stats、dsh-session-grove、archive-retention、dsh-vision-link、dsh-codex-subscription）均以正常生命周期载入，零跳过告警；官方 API Key 加载 2 个模型成功。

