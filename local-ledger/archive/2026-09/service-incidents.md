# 2026-09 归档 · 服务与会话故障

[返回本机 dsh 台账](../../../LOCAL_LEDGER.md)

> L2 归档层：该主题已闭环的早期原文，日期、命令与验证状态保持原貌，不随版本更新改写。
> 当前状态见 [service-incidents.md](../../service-incidents.md)。

<a id="sep24-session-diagnostics"></a>

## 2026-09-24 会话排查与后续问题


1. **长对话概率性"思考/操作步骤泄露 + 对话终止"**（09-24 用户报告）：主嫌疑 #3021（assembler delta 分类）+ #6532/#7123（stop 判定）。**09-24 本地全量实证（5008 条 assistant/message，5 个 workspace 全部会话）**：持久化层**零** reasoning 错合并（DUP-MERGE）、**零** reasoning-only 静默终止、**零** tool-call 后工具被跳过即 turn/end；仅 2 个会话 tool/result>tool/call（方向相反，拼接/继承噪声）。→ 泄露/终止**不落盘**，候选：① provider 侧提前 stop 且末条为旁白体（dsh 按合法 stop 接受，#6532）；② 仅实时流/渲染层伪影（但 `assistant-stream.ts` 分桶只合并同类型同 index 相邻记录、`assembler.ts` 分类正确，代码层未见串道）；③ 事发会话不在本机 ~/.dsh。**探针可复用**：`.scratch/scan-log.ts`（泄露/reasoning-only）、`.scratch/scan2.ts`（工具跳过/计数失衡），跑法 `mise exec node@22 -- ./node_modules/.bin/tsx .scratch/scan-log.ts`；日志为多帧 zstd，须用 `scanZstdFrames`+`decompressZstdFrame`（帧={start,end}），事件 schema 为 `o.data.message.content[]`。**下一步需一个具体事发会话/截图**做文本比对定位。→ **09-24 已定论（用户确认"发继续即恢复且最终成功"）**：非客户端/存储 bug；= **模型侧提前 stop + dsh 接受侧缺陷**（#6532/#7123 同族：空/旁白体回复被判合法 stop，empty-response guard 不触发）。本地量化：319 回合命中"末条旁白体无 tool-call → turn/end → 下条用户输入为继续"签名 **1 例（≈0.3%）**；"泄露感"= 被截断回合的末条本就是模型的过程旁白。**决策=A**：记录在案 + 上游 #6532/#7123 回帖补证据（含 319/1 量化与"继续即恢复"行为特征）；不做本地守卫（误判风险）。探针 `.scratch/scan3.ts` 可复用。**09-24 已执行 A**：上游回帖已发并验证在帖——#6532（guard 不触发 + 319/1 量化 + "继续即恢复"行为特征 + 守卫按"实质答案"判定建议）、#7123（同族接受侧缺陷、旁白体变体 1/319、reasoning-only 本地 0 例）。
**09-24 最终定论（上游 PerryLink 回帖 + 本地核实）**：本事件 = **SSE 流截断（无 `[DONE]`）→ `parseSse` 抛 `STREAM_CLOSED`（sse.ts:20-23 契约："truncated response — the model call cannot be trusted"）→ 该 attempt 不提交 assistant message（llm-retry 测试 transport-recovery.spec.ts:178/195 锁定）→ turn/end 带该 code 且**不自动重试**（`DEFAULT_RETRYABLE_CODES` 无 STREAM_CLOSED，retry-policy.ts:18-24）**。由此全部观测自洽：实时看到流式块（含思考/步骤旁白）→ 回合终止 → 持久化日志该回合无 assistant message（故全量扫描"干净"）→ 手动"继续"= 手动重发，即恢复。**配置旋钮**（如需自动重试）：provider 路由 `config.retryPolicy.retryableCodes` 加入 `STREAM_CLOSED`（docs/config-catalog.md:1201；本机 cordis.yml/settings.yaml 当前未设，走默认）。**决策：保持默认不加**——本机会话 tool-heavy，截断 attempt 可能已产生部分工具调用，自动重发=一次完整大上下文请求且无法排除重复副作用；0.3% 频率下手动"继续"成本更低。
**09-24 载入历史复发定论**：两个长会话在写时桌面窗口仍卡"载入历史"。对照实验：同一时刻同一 2.0MB 在写会话（三端会话打通），Chrome 新 client **2.1s 载入 89 行**；host 事件循环正常（index avg 3ms / CPU 4.5% / yield=10 在跑）。→ host 与 bundle 均正常；桌面窗口卡死=**WKWebView 页面状态恢复**把重启前的卡住页面（openState=loading）原样 reinstated，未重新 boot。**解法=该窗口 ⌘R（或新窗口）**；ceiling 修复保证新 boot 页面 ≤30s 自愈。探针/计时法：tbrowse 搜索框定位会话→点击→轮询"载入历史…"消失与 `[data-chat-flow]` 行数。
2. 载入历史卡顿：fix 1/2 待守护重启后复测（idle watcher 会自动重启并写 `/tmp/dsh_idle_restart_marker`）。
3. `dsh-root` 缺 `lib/types/{index,invariant,startup}.js` 的根因（全量 host tsdown 被挡）。
4. dock 分支两条 WIP 测试类型错误（[构建已知坑 b](../../runtime-and-build.md#build)）是否要修。

<a id="sep24-session-fixes"></a>

## 2026-09-24（fix #6978 / #7527 出产物）
- 目标：只重出 `session-persistence-jsonl`（host 面）与 `session-controller`（client 面）两个包。
- 失败路径（勿再走）：
  1. `pnpm run build:lib:host`（= `tsc -b tsconfig.host.json && tsdown`）→ 被 [构建已知坑 b](../../runtime-and-build.md#build) 两条 WIP 测试类型错误挡死（分支切换使增量失效后才会暴露；增量未失效时曾"侥幸"通过）。
  2. 直接 `tsdown --env.DSH_BUILD_FACE host` → `[@deepseek-ai/dsh-root] Cannot find entry: lib/types/{index,invariant,startup}.js`（[会话排查第 3 项](#sep24-session-diagnostics) 未决）。
- 成功路径（**以后照抄**）：
  1. `mise exec node@22 -- ./node_modules/typescript/bin/tsc -b tsconfig.host.json --noCheck`（发射全部 lib/types，绕过 WIP 测试错误）
  2. 包级出 bundle：`mise exec node@22 -- pnpm --filter @deepseek-ai/dsh-session-persistence-jsonl exec tsdown --env.DSH_BUILD_FACE host`
  3. client 面：`mise exec node@22 -- ./node_modules/.bin/tsdown --env.DSH_BUILD_FACE client`（本次成功；若报 dsh-root 同类错误则改包级）
  4. 验证：`grep -o "ZSTD_DECODE_YIELD_INTERVAL_MS = [0-9]*" packages/session/session-persistence-jsonl/lib/index.js` 应为 10；`grep -o "OPEN_CEILING_MS = .*" packages/api/session-controller/lib/client.js` 应存在
- 生效方式：host 侧需重启守护（`launchctl kickstart -k gui/$(id -u)/com.deepseek.dsh-web`）；**dsh 在工作中禁止重启**，用 `/tmp/dsh_idle_watcher.sh`（空闲判据：3 分钟无 journal 写入 且 无外部 ESTABLISHED 连接）自动择机重启，结果写 `/tmp/dsh_idle_restart_marker`、心跳写 `/tmp/dsh_watcher_heart.log`。
- 纠错记录：tsdown 配置为 `clean:false`，**不会**清 lib；曾误判"tsdown 清空 lib/types"，实际缺失源于 dsh-root 入口问题（[会话排查第 3 项](#sep24-session-diagnostics)）。

<a id="sep24-web-boot"></a>

## 2026-09-24 事故：web boot "Failed to load plugins / 35 entries did not activate"
- 现象：桌面/网页全白或报插件加载失败，所有插件 pending 等 `locale` 等服务；manifest entries 从 60 掉到 54。
- 根因（**构建顺序不一致**，我引入）：client 包的 node 入口 `lib/index.js` 与 `lib/client.js` 由**包级 tsdown 从 `lib/types/`（tsc 产物）打包**。当天先跑了 tsdown client（11:28，吃了 master 时代旧 types，含 `.volatile()` 调用），后跑 `tsc -b tsconfig.client.json --noCheck --force`（11:34，重发射 dock 一致 types）→ bundle 与 types 错位；同时 `tsc -b host --noCheck` 重编了 vendor schemastery（dock 版**无** `.volatile` API）→ 9 个包 node 入口 import 抛 `….volatile is not a function` → host 装配时剔除 → 依赖它们服务的插件全部 pending。
- 诊断捷径（**以后照抄**）：`node --input-type=module -e "await import('<pkg>/lib/index.js')"` 直接试 import 缺失包的 node 入口，报错即真凶；manifest 与 workspace `dsh.client` 包做差集定位缺失集。
- 修复：`tsc -b tsconfig.client.json --noCheck --force` → **再** `tsdown --env.DSH_BUILD_FACE client` → 重启守护 → entries 60、boot 恢复。
- **构建铁律（补充[构建配方](../../runtime-and-build.md#build)）**：任何 face 的构建必须**先 tsc 发射、后 tsdown 打包**，同一次完成；若怀疑产物错位，加 `--force` 全量重发射后再打包；构建后用 import 探针验证关键包 node 入口可加载。
- 另：曾手工补 18 个 workspace 符号链接（root 与 apps/cli 的 node_modules/@deepseek-ai/ 下 9 包）——事后证明**非**本事故根因，但保留无害；若再遇"包发现不到"先跑 import 探针而非补链。
