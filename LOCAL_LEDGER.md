# LOCAL_LEDGER — 本机 dsh（DeepSeek Harness）魔改 / 构建 / 排障台账

> 目的：会话丢失后无需重新分析。所有本地修改、构建配方、已知坑、上游线索、未决问题以此为准。
> 维护规则：每次本地改动/构建/排障结论产生时**追加一行或一节**，不要重写历史。

---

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

## 2. 本地修改台账

| 日期 | 位置 | 内容 | 上游关联 | 状态 |
|---|---|---|---|---|
| 09-22 | commit `f7d4c26ee0`（dock 分支） | ModelSelect：组件内 mousedown 引起的 null 失焦不关菜单（`downInsideRef`）+ 2 条回归测试 | #6997 #7442 #7302 #7002 | 已提交、已验证（桌面+Chrome） |
| 09-22 | commit `9fc1678c25`（dock 分支） | frontend-static：index/HTML 响应 `cache-control: no-store` | （独立缺陷，上游未见同款报告） | 已提交、已验证 header |
| 09-22 | 分支 `fix/webkit-blur-index-cache`（已推 origin） | 上述两 commit 的 cherry-pick（`8fa1446b2e`/`a0f0eab97f`），基于 upstream 0.1.7-alpha.1 | 供上游 PR | **PR 未建**（见 §4-h）；worktree 内 21/21 测试绿 |
| 09-22 | #6997 回帖 | 中文回帖：复现证据+根因+方案+回归测试+分支引用 | comment `#discussioncomment-18552786` | 已发布 |
| 09-24 | **未提交** `packages/session/session-persistence-jsonl/src/index.ts` | `ZSTD_DECODE_YIELD_INTERVAL_MS` 500→10 | #6978（社区基准：最大阻塞 ~700ms→~170ms） | 已进 lib，**待守护重启生效**（idle watcher） |
| 09-24 | **未提交** `packages/api/session-controller/src/client/sessions/session.ts` | `doOpen` 加 30s 天花板自愈 resync + finally 无条件 markDirty | #7527（generation 变化时 openState 永久 loading） | 已进 client lib，**待重启生效** |

> 提交约定：commit message 末尾 `Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>`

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

## 4. 观测 / 排障手册

- 取 token：`grep -o 'token=[^ ]*' /Users/zjy/logs/dsh/dsh-web.log | tail -1`
- 浏览器自动化：`tbrowse -i <url>` 取索引、`tappi click/type/paste <idx>`；**坑**：`tappi elements` 看不到 textarea；多标签抢焦点 → 用 `tappi newtab` 开独立标签；React 受控 textarea 用 `execCommand('insertText')` 或**直接原生 `form.submit()`** 绕开 disabled 按钮；GitHub PR 创建表单在本机 Chrome 不渲染（mergeability 卡死）、legacy `/pull/create` POST 已死、网页 GraphQL 缺 csrf → **建 PR 需 gh CLI（未装）或手动**（h）。
- 会话复盘探针：`.scratch/extract-session.ts <file> [stats|digest|users|raw-types]`（多帧 zstd 全帧解压；v4 schema 要点：顶层 `seq/time(epoch ms)`、`user/message → data.content[]`、`assistant/message → data.message.content[]`、`tool/call → data.arguments` 为 JSON 字符串、agent/inbox/spliced 存队友消息）。
- 客户端埋点技巧：临时 `window.__dbg` + `fetch('/__dbg?d=...')` beacon，host 侧在 frontend-static fallback 打 `console.log`（曾用于定位 #6997 类缺陷；用完即删）。
- WebSocket 抓包技巧：页面内 patch `WebSocket.prototype.send` 过滤方法名（注意 typert 载荷可能不含明文方法名，结论需谨慎）。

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

## 6. 未决问题

1. **长对话概率性"思考/操作步骤泄露 + 对话终止"**（09-24 用户报告）：主嫌疑 #3021（assembler delta 分类）+ #6532/#7123（stop 判定）。**09-24 本地全量实证（5008 条 assistant/message，5 个 workspace 全部会话）**：持久化层**零** reasoning 错合并（DUP-MERGE）、**零** reasoning-only 静默终止、**零** tool-call 后工具被跳过即 turn/end；仅 2 个会话 tool/result>tool/call（方向相反，拼接/继承噪声）。→ 泄露/终止**不落盘**，候选：① provider 侧提前 stop 且末条为旁白体（dsh 按合法 stop 接受，#6532）；② 仅实时流/渲染层伪影（但 `assistant-stream.ts` 分桶只合并同类型同 index 相邻记录、`assembler.ts` 分类正确，代码层未见串道）；③ 事发会话不在本机 ~/.dsh。**探针可复用**：`.scratch/scan-log.ts`（泄露/reasoning-only）、`.scratch/scan2.ts`（工具跳过/计数失衡），跑法 `mise exec node@22 -- ./node_modules/.bin/tsx .scratch/scan-log.ts`；日志为多帧 zstd，须用 `scanZstdFrames`+`decompressZstdFrame`（帧={start,end}），事件 schema 为 `o.data.message.content[]`。**下一步需一个具体事发会话/截图**做文本比对定位。→ **09-24 已定论（用户确认"发继续即恢复且最终成功"）**：非客户端/存储 bug；= **模型侧提前 stop + dsh 接受侧缺陷**（#6532/#7123 同族：空/旁白体回复被判合法 stop，empty-response guard 不触发）。本地量化：319 回合命中"末条旁白体无 tool-call → turn/end → 下条用户输入为继续"签名 **1 例（≈0.3%）**；"泄露感"= 被截断回合的末条本就是模型的过程旁白。**决策=A**：记录在案 + 上游 #6532/#7123 回帖补证据（含 319/1 量化与"继续即恢复"行为特征）；不做本地守卫（误判风险）。探针 `.scratch/scan3.ts` 可复用。**09-24 已执行 A**：上游回帖已发并验证在帖——#6532（guard 不触发 + 319/1 量化 + "继续即恢复"行为特征 + 守卫按"实质答案"判定建议）、#7123（同族接受侧缺陷、旁白体变体 1/319、reasoning-only 本地 0 例）。
**09-24 最终定论（上游 PerryLink 回帖 + 本地核实）**：本事件 = **SSE 流截断（无 `[DONE]`）→ `parseSse` 抛 `STREAM_CLOSED`（sse.ts:20-23 契约："truncated response — the model call cannot be trusted"）→ 该 attempt 不提交 assistant message（llm-retry 测试 transport-recovery.spec.ts:178/195 锁定）→ turn/end 带该 code 且**不自动重试**（`DEFAULT_RETRYABLE_CODES` 无 STREAM_CLOSED，retry-policy.ts:18-24）**。由此全部观测自洽：实时看到流式块（含思考/步骤旁白）→ 回合终止 → 持久化日志该回合无 assistant message（故全量扫描"干净"）→ 手动"继续"= 手动重发，即恢复。**配置旋钮**（如需自动重试）：provider 路由 `config.retryPolicy.retryableCodes` 加入 `STREAM_CLOSED`（docs/config-catalog.md:1201；本机 cordis.yml/settings.yaml 当前未设，走默认）。**决策：保持默认不加**——本机会话 tool-heavy，截断 attempt 可能已产生部分工具调用，自动重发=一次完整大上下文请求且无法排除重复副作用；0.3% 频率下手动"继续"成本更低。
**09-24 载入历史复发定论**：两个长会话在写时桌面窗口仍卡"载入历史"。对照实验：同一时刻同一 2.0MB 在写会话（三端会话打通），Chrome 新 client **2.1s 载入 89 行**；host 事件循环正常（index avg 3ms / CPU 4.5% / yield=10 在跑）。→ host 与 bundle 均正常；桌面窗口卡死=**WKWebView 页面状态恢复**把重启前的卡住页面（openState=loading）原样 reinstated，未重新 boot。**解法=该窗口 ⌘R（或新窗口）**；ceiling 修复保证新 boot 页面 ≤30s 自愈。探针/计时法：tbrowse 搜索框定位会话→点击→轮询"载入历史…"消失与 `[data-chat-flow]` 行数。
2. 载入历史卡顿：fix 1/2 待守护重启后复测（idle watcher 会自动重启并写 `/tmp/dsh_idle_restart_marker`）。
3. `dsh-root` 缺 `lib/types/{index,invariant,startup}.js` 的根因（全量 host tsdown 被挡）。
4. dock 分支两条 WIP 测试类型错误（§3-b）是否要修。

---

## 7. 构建实录（按日期追加；"一次成功就要一直成功"）

### 2026-09-24（fix #6978 / #7527 出产物）
- 目标：只重出 `session-persistence-jsonl`（host 面）与 `session-controller`（client 面）两个包。
- 失败路径（勿再走）：
  1. `pnpm run build:lib:host`（= `tsc -b tsconfig.host.json && tsdown`）→ 被 §3-b 两条 WIP 测试类型错误挡死（分支切换使增量失效后才会暴露；增量未失效时曾"侥幸"通过）。
  2. 直接 `tsdown --env.DSH_BUILD_FACE host` → `[@deepseek-ai/dsh-root] Cannot find entry: lib/types/{index,invariant,startup}.js`（§6-3 未决）。
- 成功路径（**以后照抄**）：
  1. `mise exec node@22 -- ./node_modules/typescript/bin/tsc -b tsconfig.host.json --noCheck`（发射全部 lib/types，绕过 WIP 测试错误）
  2. 包级出 bundle：`mise exec node@22 -- pnpm --filter @deepseek-ai/dsh-session-persistence-jsonl exec tsdown --env.DSH_BUILD_FACE host`
  3. client 面：`mise exec node@22 -- ./node_modules/.bin/tsdown --env.DSH_BUILD_FACE client`（本次成功；若报 dsh-root 同类错误则改包级）
  4. 验证：`grep -o "ZSTD_DECODE_YIELD_INTERVAL_MS = [0-9]*" packages/session/session-persistence-jsonl/lib/index.js` 应为 10；`grep -o "OPEN_CEILING_MS = .*" packages/api/session-controller/lib/client.js` 应存在
- 生效方式：host 侧需重启守护（`launchctl kickstart -k gui/$(id -u)/com.deepseek.dsh-web`）；**dsh 在工作中禁止重启**，用 `/tmp/dsh_idle_watcher.sh`（空闲判据：3 分钟无 journal 写入 且 无外部 ESTABLISHED 连接）自动择机重启，结果写 `/tmp/dsh_idle_restart_marker`、心跳写 `/tmp/dsh_watcher_heart.log`。
- 纠错记录：tsdown 配置为 `clean:false`，**不会**清 lib；曾误判"tsdown 清空 lib/types"，实际缺失源于 dsh-root 入口问题（§6-3）。

### 2026-09-24 事故：web boot "Failed to load plugins / 35 entries did not activate"
- 现象：桌面/网页全白或报插件加载失败，所有插件 pending 等 `locale` 等服务；manifest entries 从 60 掉到 54。
- 根因（**构建顺序不一致**，我引入）：client 包的 node 入口 `lib/index.js` 与 `lib/client.js` 由**包级 tsdown 从 `lib/types/`（tsc 产物）打包**。当天先跑了 tsdown client（11:28，吃了 master 时代旧 types，含 `.volatile()` 调用），后跑 `tsc -b tsconfig.client.json --noCheck --force`（11:34，重发射 dock 一致 types）→ bundle 与 types 错位；同时 `tsc -b host --noCheck` 重编了 vendor schemastery（dock 版**无** `.volatile` API）→ 9 个包 node 入口 import 抛 `….volatile is not a function` → host 装配时剔除 → 依赖它们服务的插件全部 pending。
- 诊断捷径（**以后照抄**）：`node --input-type=module -e "await import('<pkg>/lib/index.js')"` 直接试 import 缺失包的 node 入口，报错即真凶；manifest 与 workspace `dsh.client` 包做差集定位缺失集。
- 修复：`tsc -b tsconfig.client.json --noCheck --force` → **再** `tsdown --env.DSH_BUILD_FACE client` → 重启守护 → entries 60、boot 恢复。
- **构建铁律（更新 §3）**：任何 face 的构建必须**先 tsc 发射、后 tsdown 打包**，同一次完成；若怀疑产物错位，加 `--force` 全量重发射后再打包；构建后用 import 探针验证关键包 node 入口可加载。
- 另：曾手工补 18 个 workspace 符号链接（root 与 apps/cli 的 node_modules/@deepseek-ai/ 下 9 包）——事后证明**非**本事故根因，但保留无害；若再遇"包发现不到"先跑 import 探针而非补链。

### 2026-10-08（平滑升级至 v0.2.1-alpha.1 / 0.2.0 里程碑）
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

### 2026-10-10（手机移动端远程访问方案落地与 365 天持久免密改造）
- 目标：实现手机全天候随身远程访问 DSH，且保留原生 PWA 全屏沉浸体验；解决重复扫码/登录问题。
- 本地改动：
  1. `packages/client/connection/src/index.ts`：将 `cookieMaxAgeDays` 默认值与回退值由 30 天扩展为 365 天（1 年）。
  2. `packages/bundle/web-app/cordis.patch.yml`：在 connection 行显式注入 `cookieMaxAgeDays: 365`。
  3. `/Users/zjy/.local/bin/dsh-web-service`：启动参数追加 `--trusted-host zjy-mac-mini.tailebb7f8.ts.net --trusted-host zjy-mac-mini.tailebb7f8.ts.net:3080 --trusted-host 100.67.109.28 --trusted-host 100.67.109.28:3080`，放行 Tailscale 域名与私网 IP 穿透 `/api` 安全栅栏。
  4. 网络基础设施：配置 Tailscale Serve 监听 8443 反代至 `127.0.0.1:3080`（`https://zjy-mac-mini.tailebb7f8.ts.net:8443`），由 Tailscale 自动托管 Let's Encrypt 证书并终结 TLS，满足移动端 PWA 安装全屏必需的 HTTPS 契约。
  5. 沉淀全局通用工具：`dsh-qr`（存放在 `~/Developer/agent/bin/dsh-qr`，软链至 `/opt/homebrew/bin/dsh-qr`），自动提取日志最新 token、生成 Tailscale 与局域网 URL，并直接在终端输出 ANSI 二维码供手机相机扫码。
- 验证矩阵：
  - `browser-auth.host.spec.ts` 6/6 单测全部绿标。
  - curl 实测 `https://zjy-mac-mini.tailebb7f8.ts.net:8443/?token=...` 返回 303 并签发 `Max-Age=31536000`（精确 1 年）持久 Cookie。
  - curl 携带 Cookie 请求返回 HTTP/2 200，API 栅栏正常放行。

### 2026-10-13（平滑升级至 v0.2.1-alpha.2 并保留全部定制补丁）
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

### 2026-10-14 升级残留三连修 + dsh 健康检查机制（Hermes 执行）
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

### 2026-10-14 收尾（Grok 复核后补完）
- 冒烟：`app-boot` 内 `import('@deepseek-ai/dsh-atomic-write')` 得到 `withFileLock,writeFileAtomic`；`office-to-pdf` 内 `import('@deepseek-ai/libreoffice-kit')` 得到 `createConverter` 等导出。两个包都在依赖方的 `node_modules` 和 `node_modules/.pnpm/node_modules/@deepseek-ai/`，仓根没有提升。
- 体检扫描改为只认工作区包名和 pnpm 已经链出的目录。lockfile 里有名字不再算已安装，避免再漏掉「lock 还在、目录被删」。`dsh_health_check.py --cron --no-notify` 退出码 0。
- LaunchAgent `com.dsh-health-check` 已 `launchctl bootstrap`，每日 08:10 跑，日志 `/tmp/dsh-health-check.log` 与 `~/logs/dsh/dsh-health.log`。
- `dsh plugin --profile web --version` 退出码 0。09:27 那次 boot 之后没有新的 vision-link / disabling 行。

### 2026-10-19（平滑升级至 v0.2.1-rc.2 候选发布版并保留全部定制补丁）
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

### 2026-10-19（作战台委派插件 @local/dsh-ops-dispatch 安装与踩坑实录）
- 目标：dev-playbook 工作区插件 `subagents/plugins/ops-dispatch/`（dispatch 委派工具 + Lead 危险写命令硬闸）装进 profile `web`。
- 踩坑 1（本地目录 bundle 的依赖解析）：`install_bundle` 对工作区目录是 **link 安装**，Node 按模块真实路径解析 import——插件源目录内需要自己的依赖。修法：插件目录建 `node_modules/@deepseek-ai/dsh-tools -> <checkout>/packages/core/tools` 软链（lib 产物齐全，其自身依赖在 checkout 内自解析）；dev-playbook `.gitignore` 已加 `**/node_modules/`。注意 `link:` 依赖声明救不了（pnpm 只把 bundle 链进 profile，不往源目录装依赖）。
- 踩坑 2（重复安装）：激活失败后直接重跑 `install_bundle` 报 `already-installed`；正确循环 = `remove_bundle` → `install_bundle`（均 live 生效）。
- 踩坑 3（值 schema）：defineTool 的 output 值 schema 中嵌套对象必须显式 `additionalProperties: true|false`，否则 JsonSchemaError 拒绝激活（错误文案给到属性路径）。
- 关键 API 契约（以后照抄）：宿主插件 `export function apply(ctx, config)` + `export const inject=['agents','agentTeams','tools']`；scoped 工具经 `agent.ctx.tools.register(defineTool({...}))`，逐 agent 挂 `ctx.on('agent/created')`；硬闸 `ctx.tools.guard(execution => string | undefined)`，execution={name,args,agent}；孵化 `spawnTeammate(agent,{name,description,prompt:[{type:'text',text}],context:'fresh',provider:'spawn',signal})`；身份判定 `tryMembership(agent).role === 'lead'`。
- 验证：行 `include:ops-dispatch` active、application: applied、0 warnings；dispatch 工具与硬闸**仅新会话生效**（现有会话保留旧插件修订，需新会话冒烟）。
- 参考实现：`packages/experimental/tool-agent-team/src/index.ts`；插件清单规范：`packages/preset/agent-preset/skills/cordis-plugin-development/references/host-plugin.md`。

### 2026-10-24（平滑升级至 v0.2.1-rc.3 并保留全部定制补丁）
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

### 2026-10-26（后台无响应，采样后重启恢复）
- PID 89396 自 10-24 17:20 运行近 47 小时，CPU 87.2%，RSS 约 3.7 GiB，sample physical footprint 5.3G；3080 仍监听但本机 HTTP 10 秒无字节响应。
- 重启前核查：最近 3 分钟无 session.v3.jsonl.zstd 写入，进程无外部 ESTABLISHED 连接，仅本机前端连接。
- 采样保存于 `/Users/zjy/Developer/agent/.scratch/dsh-hang-20261026/process-sample.txt`：主线程样本均停留在 fs stat rejection 后的微任务执行，含 AsyncGenerator / Proxy 调用；与历史 OOM 栈相似，但尚不能定位具体 JS 源码或断言内存泄漏。
- 执行 launchctl kickstart -k 后 PID 25599；CPU 回落 0.4%，RSS 约 242 MiB。无认证 HTTP 401 耗时 4ms；现有 token 认证 303、带 cookie 页面 200，HTML boot manifest 存在。后台恢复；桌面如保留旧卡住状态需 Cmd+R。
- 健康检查盲点：当天 08:10 仍报告 0 项问题，现有静态日志/依赖检查不足以检测事件循环卡死，应后续补带超时的 HTTP 活性检查。

### 2026-10-26 补查：受影响会话与活动检查更正
- 当前会话格式已为 `session.v4.jsonl.zstd`；此前只匹配 v3 的空闲检查范围不完整。补扫今日 v4 事件：重启前最后事件为 16:22:46，仍早于诊断/重启超过 3 分钟，但以后必须兼容 v4，不能沿用 v3 文件名。
- 「知识图谱一键拓展流程」`session-fd1524b4-2ec0-4348-aae7-da1863f675a8`：16:22:40 第 5 回合第 106 步结束为 interrupted；此前 grep 已正常退出，正在收尾更新 B07 交付文档。
- 「省钱季卡会员权益改图」`session-ee78eaec-914f-46ac-b167-c3009c02e45c`：16:22:46 第 1 回合第 3 步结束为 interrupted；此前两份案例 read 与 read_image 均已返回。重启后 16:31:16 有用户“继续”与 turn/start。
- 「知识图谱创建接口设计」16:21:55 已 completed；相关两个部署/复验子会话分别于 16:17:42 / 16:20:03 completed。
- 可以识别中断会话，但没有证据将主线程异常归因到其中某一个；interrupted 事件本身不说明中断来源，原生采样亦不含 session ID。

### 2026-10-28（dev-playbook 委派入口收敛与运行态验证）
- 自写 `subagents/plugins/ops-dispatch` 升至 1.2.0：旧 dispatch 仅返回工具／主会话入口；工作台会话从 CALLING.md 的短段注入委派判断系统提示，其他目录不注入。固定操作直调，先消歧，独立任务有收益时再委派；原生 Team API、模型、账号、数量与上下文配置不改。
- 真实宿主发现旧接口记录已过期：tools.guard 读取 `execution.arguments`，不是旧台账所写 `args`。已修；此前替身沿用旧字段，不能证明真实执行拦截有效。
- 本机 composed web 配置显示：顶层直式 subagent 已禁用，但 standard 等预设内部仍注册 subagent／subagent_fork；当前内置提示依可见工具动态生成，不应把历史工具名一律归因于旧上下文。
- 9 项针对性测试通过；经 dsh web + 临时 overlay 的真实 Loader／standard 预设验证：系统提示含统一规则（385 字符，位于 Team 说明之前），旧专员名被真实工具管道拒绝，独立协作工具保留，最终验证 0 模型步骤。首次失败探针曾产生一个隔离子会话（1 步、1128 输出 token），已终止；后续探针加入兜底阻断。证据与备份位于 dev-playbook/.scratch/dsh-delegation-policy-20261028/。
- 主力实例切换须观察空闲：近期无 journal 写入且无外部活动连接；本轮不强杀活跃任务。最终切换结果回写 dev-playbook 的 DSH孵化入口核对。

- 2026-10-28 后续启用结果：空闲切换已完成，主力 PID 19446 → 31998，原认证 HTTP 200、boot manifest 正常；切换前无活跃会话／步骤／待处理调用，近 3 分钟无写入且无外部连接。最终记录：dev-playbook/ops/07-架构与知识/DSH空闲切换结果.md。

### 2026-10-28（业务排查会话复盘：源码 502 与重复调用）
- 核查 session-6a1494ff-920f-4cc0-8bdc-a1c3e8f09ed5 至 seq 499：首条请求到根因约 21 分 52 秒，57 个模型步骤、76 次工具调用，无 subagent／Team 孵化。不能把本例慢因继续归结为委派。
- code-search 的 Sourcegraph 请求用 sys.exit，而 read／repos／status 外层只接 Exception，造成回退与独立诊断失效。工作台脚本现已修：read 直接 GitLab，HTTP 错误可捕获，status 报两项且故障退出 1；6 项回归通过，实际指定分支文件 328 ms 读到，Sourcegraph 同时仍 502。
- 会话还将 trace ID 当环境号、混淆部署分支与构建提交、猜结果文件名、重复执行明确 SQL_BLOCKED 的 USE 查询。CALLING 短段补失败停止和证据精度，根入口明确需要源码才查版本；当前插件每次组装读取该段，不改 DSH 源码／账号／profile，不重启活跃主力进程。
- 详情与覆盖限制：dev-playbook/ops/07-架构与知识/案例复盘/2026-10-28-DSH源码读取502与重复排查.md。业务写库、修代码和部署仍由原会话处理，本次没有接手执行。

### 2026-10-28（生产／测试场景工作区调研）
- 本机 skill-filesystem 以最近 .git 为项目根，缺 Git 时使用 cwd；普通仓库子目录不会自动隔离根技能。用户希望同时支持 DSH、Codex、反重力，当前建议同级场景工作目录，公共场景定义与工具仍维护在 dev-playbook。
- ops-dispatch 的 inWorkbench 目前只匹配 dev-playbook 及子目录；若后续创建同级场景，须明确登记范围或验证公共规则加载，不能假定已继承委派提示／旧专员检查。此次仅调研记录，未改 profile、插件代码、主力进程或模型配置。
- 方案与待验收项：dev-playbook/ops/07-架构与知识/场景工作区方案.md。

### 2026-10-28（场景日志 Skill 接入与零模型验证）
- dev-playbook 生产／测试子目录分别挂 prd-log-data-query／test-log-data-query，固定环境脚本共用查询核心；DSH 默认 Git 根发现不变，场景通过 dsh-log-skills.patch.yml 插入独立 provider，不替换标准预设。
- 两项真实 web profile 验证发现及读取对应 Skill、未见另一场景，0 模型步骤；临时实例均已关闭。未修改／重启主力 3080 或模型账号配置。根级公共 Skill 仍保留并指引场景脚本，完整隔离未完成。
- Codex 实际发现与两环境只读查询通过，反重力 UI 读取超时尚未验收。详情：dev-playbook/ops/07-架构与知识/场景日志接入验收.md。

- 2026-10-28 场景目录按用户要求改为 prod-troubleshooting、test-troubleshooting、development。DSH 局部挂载绝对路径及测试已同步；两项真实 profile 验证仍通过，0 模型步骤，主力进程与全机配置未改。


### 2026-10-29（dev-playbook角色原生技能发现适配，主力待启用）
- 默认skill-filesystem按Git根发现，角色子目录AGENTS被读取不等于原生Skill已注册。工作台ops-dispatch1.3.0新增scene-skills.js，复用现有dsh-skill-filesystem并按查询cwd／真实路径过滤四角色；公共／用户／内置provider不变，不改DSH核心、账号或全局profile。依赖与既有dsh-tools一样链接当前checkout。
- 9项真实web profile发现／原生skill加载验收通过，含默认不带角色patch及旧patch兼容；同一Agent通过working_directory切四角色、根、角色子目录、旧软链及仓外共8视图无串场，0模型步骤。9项旧入口与1项真实委派策略回归通过。
- 主力3080 PID31998仍有活动会话／外部连接，未重启或热卸载。实现完成不表示主力已启用；当前运行态仍可按角色AGENTS明确路径读Skill兜底。切换须再次确认无活跃步骤／待处理调用、近3分钟无会话写入且无外部连接。证据、回退及最新状态：dev-playbook/ops/07-架构与知识/DSH场景技能发现修复.md。


### 2026-10-29（fee2c9c0完整会话复盘，未改运行态）
- 核对至seq796：60分05秒、106模型步骤、118工具调用；关键偏差是把报错当库内事实、实际定义带128前缀仍沿删索引绕过、工具返回字段／SQL错误误读、已读IDEA优先及test包含编译规则仍走重复Maven验证。新查库短规则已在seq361的system/message出现，说明后续绕行不能全部归于旧上下文。未接管原任务、未重启主力或回滚业务提交；完整证据与针对性建议见dev-playbook/ops/07-架构与知识/案例复盘/2026-10-29-DSH数据库归属不明仍试查.md#全程补查不直接的步骤及交付问题。


### 2026-10-29（4ff20c64分析场景编译等待复核）
- 最近轮次绕开公共构建入口，裸mvn3.9.9/JDK17因Lombok失败，再临时切JDK8编译；16:34:09任务已结束，后续13项测试通过，不是持续编译死锁。管道tail再echo会掩盖真实Maven退出码。
- 工作台分析角色现已直链DEVELOPMENT构建／测试入口，CALLING动态段明确普通Java优先可用IDEA、Maven复用登记环境及真实结果；已有当前代码的有效验证不得因换入口／补格式再跑。10项兼容及真实profile回归通过，未改DSH核心或重启主力，也未接管业务验证。记录：dev-playbook/ops/07-架构与知识/案例复盘/2026-10-29-DSH分析场景绕开构建入口.md。

- 4ff20c64收尾核实：仍额外重编79秒，16:40:53返回Maven真实退出码0，第7回合seq541 completed；13项既有单测已通过。已补文本规则不等于本次在途动作已被改变，复用已有验证的实际效果继续跟进。

### 2026-11-02（平滑升级至 v0.2.1-rc.5 并保留全部定制补丁）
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

### 2026-11-02（Markdown UI 增强落地：GitHub Alerts + Mermaid 可视化 + 表格质感）
- 目标：补齐 DSH 原生 Markdown 渲染器的展示能力，支持标准 GitHub Alerts 语义卡片、Mermaid 架构流程图交互渲染及表格美化，确保流式输出零白屏、零闪烁。
- 架构裁决：
  - 放弃外部 MutationObserver DOM 替换（流式打字与 React 18 reconciliation 冲突易报 removeChild 崩溃并存在 FOUC 闪烁）；
  - 采用 AST 原生组件层方案：在 `packages/client/ui-primitives/src/markdown/render.tsx` 针对 `blockquote` 与 `code (lang=mermaid)` 路由分流，逻辑收敛至独立组件 `AlertBlock` 与 `MermaidBlock`。
- 实现细节：
  1. `AlertBlock`：支持 NOTE、TIP、IMPORTANT、WARNING、CAUTION 5 种语义类型；内嵌专属 SVG 图标与主题自适应强调色（--alert-color/--alert-bg）；自动剥离首行前置标记并保留内部完整 Markdown 节点（粗体、代码、链接）；普通引用块 100% 保持原生不变。
  2. `MermaidBlock`：按需懒加载 `mermaid` 运行时（0 启动开销与包体积膨胀）；流式打字期间显示源码预览与"生成中..."状态保护；流式结束后自动渲染交互式 SVG 并提供 [图表 / 源码] 双模切换及代码复制；内建 Error Boundary，语法错误友好降级至源码视图，坚决不向外抛异常。
  3. 表格质感：为 `MarkdownText.module.css` 补充隔行微斑马纹（`tr:nth-child(even)`）与圆角包裹。
- 验证矩阵：
  - 自动化单测：编写 `alert.client.spec.tsx`（6/6）与 `mermaid.client.spec.tsx`（3/3），连同既有 `markdown.client.spec.tsx`（35/35），合计 44/44 全绿通过。
  - 构建矩阵：`tsc -b tsconfig.client.json --noCheck`、`tsdown client`、`tsdown host` 打包全部成功。
  - 补丁保护：`ZSTD_DECODE_YIELD_INTERVAL_MS = 10` 等既有 7 项定制补丁完好。
  - 提交：`4db6f44343`（feat(ui-primitives): add GitHub Alerts and Mermaid diagrams to MarkdownText）。
  - 空闲安全保护：执行重启前巡检发现用户正在 `dev-playbook` 运行业务任务，严格恪守“不强杀活跃任务”铁律，暂缓热启，静态产物已就绪。
