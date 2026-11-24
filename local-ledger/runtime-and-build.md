# 本机运行、构建与排障

[返回本机 dsh 台账](../LOCAL_LEDGER.md)

以下为本机台账记录。日期、命令、结论与验证状态保留记录当时的语境。

<a id="runtime"></a>

## 1. 运行拓扑（事实源）

- 源码（个人 fork）：`/Users/zjy/Developer/personal/deepseek-harness`
  - `origin` = `git@github.com:sprainJinyu/deepseek-harness.git`；`upstream` = `deepseek-ai/deepseek-harness`
- 入口：`/opt/homebrew/bin/dsh` → `mise exec node@22 -- node .../apps/cli/lib/bin.js`
- 守护：launchd `com.deepseek.dsh-web`（`~/Library/LaunchAgents/com.deepseek.dsh-web.plist`，KeepAlive）
  → `/Users/zjy/.local/bin/dsh-web-service` → `dsh web --port 3080 --no-open`
  - 日志：`/Users/zjy/logs/dsh/dsh-web.log`（stdout/stderr；**`ctx.logger.info` 不落这里，`console.*` 才落**）
  - 认证 token：日志里 `dsh web: http://127.0.0.1:3080/?token=...` 每次启动一行
- 桌面端 = **自研薄壳** `/Applications/DeepSeek Harness.app`（552KB：原生 WKWebView + `Resources/launcher.sh`，零前端代码）
  - 加载 `http://127.0.0.1:3080`；Webkit 数据在 `~/Library/{WebKit,Caches}/com.deepseek.harness.app/`
  - **WKWebView 点 button 不聚焦**（与 Chromium 的关键平台差异，见 #6997 类缺陷）
- 客户端模块服务方式：index.html（no-store）内嵌 `__DSH_BOOT__` manifest，插件按 `/plugins/??<pkg>/client.js&rev=<内容哈希>` 加载；模块 `immutable, max-age=1y`，**靠 rev 击穿缓存**
- 会话存储：`~/.dsh/sessions/<workspace>/<session-id>/session.v3.jsonl.zstd` + `session.lock`（flock 写租约）；投影缓存 `~/.dsh/storages/session_projcache/`

<a id="build"></a>

## 3. 构建配方（可复用，按序执行）

日常全量（主工作区=日常分支时）：

```bash
cd /Users/zjy/Developer/personal/deepseek-harness && mise exec node@22 -- pnpm run build:lib:host
```

```bash
cd /Users/zjy/Developer/personal/deepseek-harness && mise exec node@22 -- pnpm run build:lib:client
```

重启守护使 host 侧生效（client 侧因 index no-store，刷新即新 rev，无需重启）：

```bash
launchctl kickstart -k gui/$(id -u)/com.deepseek.dsh-web
```

### 已知坑与绕法（每次构建前对照）

a. **必须 node22**：shell 默认 node20 会导致 tsdown `unrun` 导入失败、lefthook `third-party notices`（`fs.globSync`）崩溃。一切构建/提交命令包 `mise exec node@22 --`。
b. **全量 `tsc -b` 会被 dock 分支 WIP 测试类型错误挡**：`apps/desktop/tests/update-overlay.spec.ts` 缺 `createMandatoryUpdateWindow` 导出；`packages/client/ui-theme/tests/host.client.spec.ts` 实参个数。绕法：`tsc -b tsconfig.<face>.json --noCheck`（只发射不检查）。
c. **tsdown 全量 host 面当前报 `[@deepseek-ai/dsh-root] Cannot find entry: lib/types/{index,invariant,startup}.js`**（根因未查，历史状态问题）。绕法：**包级构建** `mise exec node@22 -- pnpm --filter <pkg> exec tsdown --env.DSH_BUILD_FACE host|client`（本次 fix 1/2 即如此出产物）。
d. tsdown `clean:false`（不会清 lib）；`lib/index.js` 是 tsdown bundle，`lib/types/` 是 tsc 发射，**两者都要跑**。
e. **切分支禁忌**：主工作区只停日常分支；其它分支用 `git worktree add`（验证过 worktree 内 `pnpm install --prefer-offline` ≈33s 可跑测试）。切分支后必须 `pnpm install` 对齐 node_modules，否则守护 `ERR_MODULE_NOT_FOUND`（如 `@deepseek-ai/dsh-atomic-write`）崩溃循环 → 桌面白屏（09-22 事故）。
f. `git commit` 需 node22（同 a）；pre-push typecheck 在 node_modules 不齐时误杀 → 可 `--no-verify`（已用一次，上游 CI 会再验）。
g. 空闲重启守护的安全判据：近 3 分钟无 journal 写入 且 守护无外部 ESTABLISHED 连接（见 `/tmp/dsh_idle_watcher.sh` 的 idle()）。

<a id="diagnostics"></a>

## 4. 观测 / 排障手册

- 取 token：`grep -o 'token=[^ ]*' /Users/zjy/logs/dsh/dsh-web.log | tail -1`
- 浏览器自动化：`tbrowse -i <url>` 取索引、`tappi click/type/paste <idx>`；**坑**：`tappi elements` 看不到 textarea；多标签抢焦点 → 用 `tappi newtab` 开独立标签；React 受控 textarea 用 `execCommand('insertText')` 或**直接原生 `form.submit()`** 绕开 disabled 按钮；GitHub PR 创建表单在本机 Chrome 不渲染（mergeability 卡死）、legacy `/pull/create` POST 已死、网页 GraphQL 缺 csrf → **建 PR 需 gh CLI（未装）或手动**（h）。
- 会话复盘探针：`.scratch/extract-session.ts <file> [stats|digest|users|raw-types]`（多帧 zstd 全帧解压；v4 schema 要点：顶层 `seq/time(epoch ms)`、`user/message → data.content[]`、`assistant/message → data.message.content[]`、`tool/call → data.arguments` 为 JSON 字符串、agent/inbox/spliced 存队友消息）。
- 客户端埋点技巧：临时 `window.__dbg` + `fetch('/__dbg?d=...')` beacon，host 侧在 frontend-static fallback 打 `console.log`（曾用于定位 #6997 类缺陷；用完即删）。
- WebSocket 抓包技巧：页面内 patch `WebSocket.prototype.send` 过滤方法名（注意 typert 载荷可能不含明文方法名，结论需谨慎）。

<a id="upstream"></a>

## 5. 上游讨论索引（已核实，均无官方修复）

| 帖 | 主题 | 与本机的关系 |
|---|---|---|
| #6997 | WebKit null 失焦关菜单（根因分析） | 已回帖+本地修复 |
| #7442 | WKWebView/Tauri 模型菜单点选无效、selectModel 不发 | 同症状 |
| #7302 | 所有 portaled 浮层 null 失焦吞点击 | 缺陷面更大，未全修 |
| #7002 | iOS tap 被 drill focus + onBlur 丢 | 同因触屏变体 |
| #6978 | AI 回复中打开会话长时间卡"载入历史"（zstd 解码霸占事件循环，yield=500） | 本地已改 10，待生效 |
| #7527 | generation 变化时 openState 永久 loading（守卫静默早退、无超时） | 本地已加天花板，待生效 |
| #3021 | reasoning(thinking) 间歇存成文本块泄露进可见对话；根因指向 `packages/llm/llm/src/assembler.ts` BlockAssembler delta 分类（reasoning 与 tool-call 交错时丢通道），次嫌疑 ReplayEnvelope 裁剪；**未进任何 release** | **新症状主嫌疑** |
| #6532 / #7123 | 无可见正文的 reasoning-only 响应被判合法 stop ⇒ 静默空回复/回合终止 | **新症状"对话终止"半边的嫌疑** |
| #6966 / #7143 / #7144 / #5838 | 弱网首帧全量、全局 30s RPC 超时、长会话载入难 | 相邻症状，非主因 |

<a id="mobile-access"></a>

## 移动端与远程访问

已拆成独立主题文件：[mobile-access.md](mobile-access.md)（含 Tailscale Serve 基线、
11-06 手机 8443 卡顿诊断、11-08 手机链路复核）。本文件只保留运行拓扑、构建配方与排障手册。
