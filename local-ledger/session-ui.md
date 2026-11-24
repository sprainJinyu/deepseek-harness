# 会话界面定制

[返回本机 dsh 台账](../LOCAL_LEDGER.md)

以下为本机台账记录。日期、命令、结论与验证状态保留记录当时的语境。

<a id="markdown"></a>

## 2026-11-02（Markdown UI 增强落地：GitHub Alerts + Mermaid 可视化 + 表格质感）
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

<a id="narrow-sidebar"></a>

## 2026-11-03（手机窄屏彻底收起侧栏：窄 web 复用桌面 rail-free 折叠，未提交）
- 诉求：手机端 56px 图标栏太占位 → 要求窄屏完全隐藏侧栏、只留小的展开引导图标。
- 机制（源码核实）：`AppFrame.tsx` 折叠轨宽 `collapsedWidth` 仅 darwin/windows-titlebar 归 0（rail-free，靠 `shell.leading` 座挂 HeaderLeadingControls 展开+新建按钮）；web 折叠保留 `SIDEBAR_COLLAPSED=56` 图标栏；窄屏（<`SIDEBAR_AUTO_COLLAPSE=1024`）自动走折叠分支（`narrowExpanded` 手动展开）。`ui-sidebar` 的 `shell.leading` 注册**无条件**，挂不挂由 frame 决定；conversation 标题行经 `--dsh-frame-leading-clearance` 自动避让（`ConversationRoot.module.css:81`）。
- 改动（本地 patch，`packages/client/ui-layout/`，分支 feature/desktop-dock-attention 未提交）：
  - `src/client/AppFrame.tsx`：新增 `narrowWeb = narrow && !darwin && !windowsTitlebar`；`collapsedWidth` 对 narrowWeb 归 0；`leadingMounted = (darwin || narrowWeb) && sidebarCollapsed`；frame 加 `data-narrow` 属性。
  - `src/client/AppFrame.module.css`：`.frame[data-narrow][data-sidebar-collapsed]{--dsh-frame-leading-clearance:84px}`；`.frame[data-narrow] .leadingSeat{left:12px}`（无红黄绿，贴左上角）。
  - `tests/app-frame.client.spec.tsx`：窄 web 断言随轨宽更新（1023px 折叠 56→0；rightbar 资格边界 755/756→699/700；800px 首开 344→360；fullscreen 容不下样例 700→699）；新增用例“窄 web 折叠挂 shell.leading 座”。ui-layout 全目录 118/118 绿。
- 生效路径：仓库根 `pnpm run build:lib:client`（产物=各包 `lib/client.js`，非 lib/index.js）→ dsh-hmr stat 轮询自动推新 rev → 页面刷新即生效，**无需重启守护**。验证产物：client.js 已含 `narrowWeb`/`[data-narrow]`/84px。
- 行为备注：手机折叠态=左上角两个 28px 小按钮（展开侧栏 + 新建会话），点展开仍走宿主 `narrowExpanded` 覆盖式 280px；Windows 窄窗不受影响（narrowWeb 排除 windows-titlebar）。桌面宽 web（≥1024px）行为零变化。
- 同日踩坑（收藏面板标题被压）：座挂载时帧发布 `--dsh-frame-leading-clearance`（narrow 84px / macOS 160px），约定是**内容达左上角的主面板自行 padding 避让**（先例 `ConversationRoot.module.css:81` `padding-inline-start:max(0,calc(变量-20px))`）；收藏插件未消费导致手机端标题与引导按钮叠字。已修：`session-favorites/client.js` `.sf-header` 加 `padding-inline-start:max(0px, calc(var(--dsh-frame-leading-clearance, 0px) - 24px))` + sticky+底色防列表滚过按钮带。宽屏变量回退 0 无影响。**自研面板进入 frame 顶部带时必须消费该变量。**
- 11-03 增补（标题旁快速切换）：手机侧栏收起后切会话成本高，收藏插件加 `conversation.session.header.actions` occupant（id `session-favorites.switch`，order -10，session scope，standardProps 自带 `sessionId`/`useSessions`/`useWorkspaces`，register 带 `locale: NS` 注入 `t`）："切换 ▾" chip 弹固定定位面板：**本空间收藏**（fav∩当前会话所在 workspace.sessionIds，updatedAt 降序）→ **本空间最近**（其余 ≤12，剔除 blank/archived，当前会话蓝点标记），点行 `ctx.uiWorkspace.openSession`；外点/Escape/滚动/resize 关闭。宿主标题本体不可点（`conversation.session.header` 为 single 且 replaceRisk=shadows-shipped-ui），title-adjacent actions 是唯一规范入口；无归属 workspace 的会话回退全量列表。冒烟：假 ctx 全量 apply() 通过（6 occupant 注册）。
- 11-03 本地 patch（`~/.dsh/profiles/web/node_modules/dsh-workspace-recent-sort/lib/client.js`，**npm 升级会覆盖需重放**）：hover 简约展开是跨组定位跳动根源（纯 CSS `:hover`+max-height，无 sticky，无法根治）→ 默认改关：`DEFAULT_SETTINGS.compact=false` + `normalizeSettings` 解析改 `compact === true`（仅显式开启；旧快照固化 true 的浏览器需在 设置→工作区 拨关"工作区对话简约显示"）。compact=false 时 `data-dsh-compact` 属性不挂，全部 hover CSS 失配，回归原生列表（组展开态显示原生前几条+「展开其余N」点击展开）。快速切换由收藏插件"切换 ▾"承担。

<a id="inline-rename"></a>

## 2026-11-03（会话行双击就地改名，未提交）
- 需求：双击侧栏会话行标题直接就地编辑，不弹"重命名会话"弹窗（弹窗保留给菜单/快捷键路径）。宿主原生本就有双击（`Rows.tsx` 标题 span `onDoubleClick → onRenameRequest` → `shell.overlay` dialog）。
- 机制：`SessionNodeItem` 新增**可选** prop `onRenameCommit`（= dialog 同款 `renameSession(sessionId,title)` hop，`index.ts` `sessions.using(reference => reference.binding.session.rename(title))`）。有 hop 双击→标题单元格就地换成 `<input>`（复用 Rows.module.css 既有闲置 `.renameInput` + 新增 `.titleInput{flex:1}`），无 hop 回退旧弹窗（搜索等渲染点零扰动）。Enter/blur 提交（trim；空或不变=只关），Esc 关闭；IME composing 守卫与 dialog 同款；input 上 click/pointerdown/dblclick/keydown 全 stopPropagation（不触发行打开、不进全局快捷键）；编辑期间 `draggable=false`；提交失败 catch→重开编辑器保留草稿。
- 穿线（全部可选，`?:` 与 `| undefined` 之间必须括号包函数类型——exactOptionalPropertyTypes 两次踩坑：不写 `| undefined` 报 TS2375，写了但没括号=把 `| undefined` 挂到返回类型仍 TS2375）：`contract/slots.ts` WorkspaceBrowserInjected `renameSession?` → `index.ts` browserInjected 传入 → `WorkspaceBrowser.tsx` 主解构 → SessionTreeProps `onSessionRenameCommit?`（tree 632 行与 FlatList Pick+757 行两处渲染点各传 `onRenameCommit`）→ 顶层 1438/1452 两调用点。
- 测试：`rows.client.spec.tsx` 新增就地编辑用例（Enter/blur 提交、Esc 取消、不变/空 noop、reject 保留草稿）；`apply.client.spec.ts` 反向断言列表移除 `renameSession` 并改为验证 browser.renameSession 触达 Session face。ui-workspace 471/471 绿；oxlint 需 ≤140 列（3 处注释折行）；`pnpm run build:lib:client` → `lib/client.js` 含 renameDraft×9，刷新页面生效（无需重启守护）。

<a id="locate-current"></a>

## 2026-11-04（工作区标题栏「定位到当前会话」，未提交）
- 诉求：工作区标题右侧（搜索 / 视图 / 添加工作区）加一颗准星，把侧栏滚到当前会话，分组折叠或被「展开其余」截掉时也要露出来。
- 宿主本就有 reveal：`setRevealSessionId` → 展开所属组（`SessionTree` effect）+ `requiredWatermark` 把目标行抬出水位线 + 行 `scrollIntoView({ block: 'nearest' })` 后清掉。当前会话 = `retainedBy.mainView > 0` 的 `mainSessionId`。
- 改动（`packages/client/ui-workspace`，未提交）：`WorkspaceBrowser.tsx` 宽屏 `headerActions` 里、视图菜单前加按钮（无当前会话时 disabled）；点击先退出搜索，再 `setRevealSessionId(undefined)` + rAF 重设同一 id，避免第二次点同一条不触发。图标是内联准星 SVG。文案 `session.locate` 中英。`iconButton:disabled` 降透明度。
- 构建：包内 `tsc -b --noCheck` + `tsdown --env.DSH_BUILD_FACE client`。`lib/client.js` 已含 `LocateCurrentIcon` 与「定位到当前会话」。刷新页面即生效，无需重启守护。
- 同日补：reveal 行滚动由 `scrollIntoView({ block: 'nearest' })` 改为 `block: 'center'`。nearest 在目标位于下方时把行贴在视口底边；center 滚到侧栏中间。搜索结果点开同样走这条。已重新打包 `lib/client.js`。
- 同日补：① 对话标题双击就地改名（`ConversationSession.tsx` `CurrentTitleCrumb`，Enter/blur 提交、Esc 取消，走 `sessions.using` → `session.rename`；`ui-conversation` 已重打包）。② 工作区标题栏文件夹按钮「跳转到目录」，搜索后展开分组链并 `scrollIntoView({ block: 'center' })` 到 `[data-row-key=workspace:id]`。扁平视图不显示该按钮。`ui-workspace` 已重打包。刷新生效。
- 同日再补：改名输入框的 focus/select 挂在 `draft` 上，每次按键都重跑并全选，下一个字把整段替换掉。改为只在进入编辑（`editing`）时全选一次。目录菜单改为 `owningParentFolder` 嵌套、`--dsh-jump-depth` 每层 14px，顺序跟侧栏。`.headerActions` 的 `max-width` 从 60px（只够两个 28px 按钮）提到 128px，视图选项和添加工作区不再被裁掉。两包已重打包。
- 11-06 补：11-04 的 reveal `block:'center'` 改动当时漏改测试，`workspace-browser.client.spec.tsx` 的 "opens a Host content hit…" 断言仍期望 `nearest` 长期红。已对齐为 `{ block: 'center', inline: 'nearest' }`，ui-workspace 恢复 471/471 绿（同日另有一次宿主 auto-reveal 尝试因 jsdom 无 `CSS` 全局打红 24 测试，已按用户稳定性要求全撤回，见 [session-favorites v0.5.0](session-favorites.md#v0-5-0)）。

## 2026-11-06（后续：reveal 断言对齐 + 自动定位改插件侧）
- `workspace-browser.client.spec.tsx` 的 reveal 断言对齐本节已发布行为（`{block:'center', inline:'nearest'}`），修掉上面那次改 center 时漏更断言造成的长红；ui-workspace 471/471 恢复绿。
- 同日"WorkspaceBrowser 自动 reveal"尝试按用户稳定性要求全撤（jsdom 无 `CSS` 全局曾打红 24 测试）；自动定位改由 session-favorites 插件程序化点本准星按钮实现（补丁丢失则静默降级），见 [session-favorites v0.5.0](session-favorites.md#v0-5-0)。准星按钮本体与 reveal 机制保持不变。

<a id="nov05-workspace-brief"></a>

## 2026-11-05 · 右侧栏工作区摘要插件 @local/workspace-brief

- 目录取会话工作目录，Git 只读已登记工作区内的仓库；`/Users/zjy/Developer/agent` 当时不是 Git 仓库。源码在 `~/Developer/agent/dsh/plugins/workspace-brief`。

## 2026-11-17 · 右侧栏能打开「仓库根相对」的文件链接（ui-chat，未提交）

- 现象：会话 cwd 在 `agents/prod-troubleshooting`，回复里的仓根相对链接（`0-需求方案设计讨论/业务能力/商品搜索/粗排机制与词频量级缺陷.md`）点开右侧栏报「文件不存在，可能已被移动或删除」，而文件就在 dev-playbook 仓根。
- 根因：`packages/client/ui-chat/src/client/apply.ts` 的 `openFile` 只按会话工作目录拼绝对路径（`resolveWorkspacePath(current ?? cwd, path)`）；宿主 `workspaceFiles.stat/read` 按该 Session 的 workspaceRoot 解析，没有向上查找。模型按仓库约定写的是仓根相对路径，cwd 却在子目录 → ENOENT。
- 改动：`src/client/file-path.ts` 新增 `locateSessionFile`（先按原解析结果 stat；缺失则从工作目录起逐级向上 ≤3 层试同一相对尾段，命中用 `stat` 返回的、已解析 symlink 的绝对路径；全不命中回退原路径，保留原「文件不存在」提示）与 `workspaceFileStat(files, sessionId)`（拒绝/异常按不存在处理）。`apply.ts` 的 `openFile` 改为 await 该定位；命名空间用 `ctx.inject(['remote.workspaceFiles'], scope => …)` 拿，**不写进插件根 inject**。
- 踩坑（对应用户当场看到的报错）：第一版图省事写成 `ctx.get('remote')?.workspaceFiles`，页面弹出「无法打开文件：cannot get property "remote.workspaceFiles" without inject」——`remote` 是反射代理，访问 `remote.<ns>` 子服务必须在该 fiber 的 inject 里，`ctx.get` 绕不过守卫；改成把 `remote.workspaceFiles` 放进插件根 `inject` 又会让未挂载该命名空间的部署与测试夹具整体 mount 失败（ui-chat 单测一次红 43 条）。最终用 `ctx.inject` 子作用域：有就启用祖先搜索，没有就保持原行为。
- 验证：`tests/file-path.client.spec.ts` 7/7（存在即用、跨两层祖先命中、近祖先优先、全不命中回退、深度上限、绝对外部路径不动、无 cwd 不动）；`apply-inject` 新增「finds a link written against the tree root above the working directory」走真实 `openFile` 接线（17/17，断言 stat 依次试 cwd、父、仓根，最终以 `dsh-resource://file/session/root-1/notes/a.md` 打开）；`chat-apply` 15/15（不提供该命名空间时行为与改前一致）；`tsc -b tsconfig.client.json` 通过；`tsdown` 重打包 `lib/client.js` 后 rev 由 `185497eedca3` → `0643c3ef4f81`（第一版）→ `25b3172f50b3`（最终版），用启动 token 取最终 rev 的 bundle 逐字确认运行中宿主已在发 `workspaceFileStat(files, sessionId)` 版本，无需重启守护。`apps/web` 重打包后主 chunk hash 未变——ui-chat 是运行期按包加载，没打进 shell。
- 未闭环：真实点击由用户刷新后确认（浏览器手势不在命令行内；第一版已确认会在运行时抛守卫错误，说明「bundle 已更新」不等于「行为已正确」）。`apps/web/dist` 改前备份在 `/tmp/dsh-web-dist-backup-114018`。
- 顺带限制：`fileImages.resourceAddress`（Markdown 图片）仍按 cwd 绝对化，同场景的图片路径未纳入本次修复。
