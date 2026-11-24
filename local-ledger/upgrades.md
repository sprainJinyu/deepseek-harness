# 本机版本升级与补丁迁移

[返回本机 dsh 台账](../LOCAL_LEDGER.md)

以下为本机台账记录。日期、命令、结论与验证状态保留记录当时的语境。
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

<a id="v0-2-2-rc-5"></a>

## 2026-11-24（平滑升级至 v0.2.2-rc.5 并全量守护本地定制特性）
- 目标：合并官方最新候选版 `dsh-v0.2.2-rc.5`（含 rc.4 内容安全/拒答码 `CONTENT_REFUSED` 与 LiveShare Electron Tunnel 修复 + rc.5 Web 搜索双通道智能路由 `#8707`，DeepSeek 官方模型默认走 Messages 内置服务端搜索）。
- 升级前置整理与防灾快照：
  1. 固化本地工作区既有改动：L0/L1/L2 台账重构（commit `d3da59d061`）、client 延迟批加载 `adoptDeferred` 与 `file-path` 祖先回退解析（修复 `boot.ts` `prefer-const` lint 后 commit `2eab49c270`）。
  2. 安全备份分支：`backup/before-rc-5-upgrade`。
  3. 用户运行配置快照：`rsync -a --exclude="node_modules" --exclude=".git" --exclude="sessions" /Users/zjy/.dsh/ /Users/zjy/.dsh.bak-20261124/`。
- 合并与构建：
  - `mise exec -- git merge dsh-v0.2.2-rc.5`：**零冲突**平滑合入（448 files changed）。
  - `mise exec -- pnpm install`：398 个 workspace 项目 3.1s 完成对齐。
  - `mise exec -- pnpm build`：10/10 门禁全绿（58.45s，输出 499 client artifacts）。
- 自动化测试回归：
  - 核心 + 定制包回归（`llm-deepseek` / `web` / `tool-web` / `web-search-deepseek` / `ui-settings-web-search` / `ui-primitives` / `modules` / `ui-chat` / `web(client)` / `ui-conversation` / `ui-workspace`）：**290 文件、6309/6309 用例全绿**；
  - 桌面布局与注意力提示（`ui-layout`）：**7 文件、133/133 用例全绿**；
  - 本地关键插件：`model-quota` **13/13**、`dsh-vision-link` **27/27** 全绿。
- 服务重载与核验：
  - `dsh --version` = `0.2.2-rc.5`，`dsh --profile web --dump-config` 校验通过，`dsh plugin --profile web --version` = `12.3.4`；
  - `launchctl kickstart -k gui/$(id -u)/com.deepseek.dsh-web` 重启守护后，`http://127.0.0.1:3080/` 返回 401 标准鉴权页，`~/logs/dsh/dsh-web.log` 新启动段所有插件正常挂载，零警告零错误。

## 历史明细（已归档）

早期阶段原文按月份下沉到 L2，检索入口：[2026-10](archive/2026-10/timeline.md)。
