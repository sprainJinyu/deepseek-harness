# 视觉风格切换插件

[返回本机 dsh 台账](../LOCAL_LEDGER.md)

以下为本机台账记录。日期、命令、结论与验证状态保留记录当时的语境。

<a id="initial"></a>

## 2026-11-03（视觉风格插件 @local/dsh-style-switcher 落地：侧栏入口 + 全应用五风格切换）
- **诉求**：带左侧边栏入口的插件，一键切换整个应用视觉风格，5 种风格且像素风为其中之一。
- **源码**：`/Users/zjy/Developer/agent/dsh/plugins/dsh-style-switcher/`（link 装入 web profile，行 `dsh-style-switcher`，包 `@local/dsh-style-switcher`；零 npm 依赖；`scripts/build.mjs` 把 Silkscreen woff2 内联成 base64 产出 `client.js`，改源码后先重建）。
- **机制（可复用）**：五风格 = 五个 `ctx.theme.register({id, colorScheme, tokens})` 注册主题（id：`style-pixel`/`style-terminal`/`style-cyber`/`style-sakura`/`style-ink`），tokens 覆盖 ~75 枚 `--dsw-alias-*`/`--dsw-specific-*`/`--dsw-radius-*`/`--dsw-font-family*` 关键字，presenter 已负责投影，全应用（侧栏/会话/菜单/代码块）零组件改动。token 表达不了的形体/字型/质感由插件自持样式表承担，按 `html[data-dsh-style=<id>]` 限定（elevation 三件套须按 `body, body *` 逐元素重申明——基座就是逐元素声明的，body 行内覆盖传不进后代）。结构样式表与属性在 dispose 时移除，卸载即还原。
- **持久化（踩坑 1，核心）**：`ctx.theme.setTheme(id)` 只把 light/dark/system 写进宿主持久设置，自定义 id 不写盘 → 插件自持 `localStorage dsh.style-switcher.v1`，boot 时恢复。**但** ui-theme 的 `ThemeRuntime.adopt()` 在宿主设置快照后到（异步，插件 apply 之后）会把偏好覆盖回持久值，自定义主题被顶掉；时间窗再断言（6s/5 次）不可靠（设置装载可晚于窗口）。**确定性修法**：注入 `configForms`，订阅 `ctx.configForms.get('ui-theme')`（`getSnapshot().status`='loading'|'ready'|'unavailable' + `subscribe` 返 disposer），在**首次 ready** 时再断言一次；同时 `paint` 里只能在 adoptedReady 之后才允许清除记录（否则 adopt 引发的 theme/change 会先把 record 清掉，再断言已无据）。
- **UI 面**：`sidebar.panellist` id `style-switcher` order 20（自绘四色块 SVG 图标，active 色随 `--dsw-alias-brand-primary`）+ `main` key `style-switcher`（五卡片 + 各风格缩略 mock + 恢复默认 trio：跟随系统/浅色/深色）。locale 走 `ctx.locale.register`（zh/en 全量），meta 在 `locale/*.json`，图标 `icon.svg`。段落组件只吃 tokens。
- **踩坑 2**：`cua` 裸工具 `pressKey` 的 param 名是 `key` 且不认 `cmd+r`（Unknown key name），发不了组合键；退而求其次 `osascript keystroke "r" using command down` 触发 WebKit 刷新（WKWebView ⌘R 有效，见 [桌面载入历史排查](archive/2026-09/service-incidents.md#sep24-session-diagnostics)）。坐标点击用 `relative:true` 千分比，卡片五连点命中稳定；AX dump 巨大（~20k tokens/次），坐标优先。
- **验证（11-03）**：`plugin_manager install_bundle` → `application: applied`（0 警告，仅有既存 ops-dispatch 冲突）；`cordis_inspect_query` Slots 实测两占位 active、Theme.listTokens 全量关键字在册；桌面端实测五风格截图全通过（像素/终端/赛博/樱花/水墨），刷新后风格保持（修复后复测通过），测试后用户状态还原（跟随系统+原面板）。截图存 `/Users/zjy/Developer/agent/report/style-switcher/*.webp`。
- **边界**：每风格单一 colorScheme（不随系统深浅自切换，属设计取舍）；像素风正文仅拉丁走 Silkscreen（CJK 回退系统字）；`--dsw-menu-surface-fill` 被样式改为不透明后菜单毛玻璃消失（预期内）。

<a id="refresh-fix"></a>

## 2026-11-04（dsh-style-switcher 刷新丢皮根因与修复）
- **症状**：刷新即回默认、无报错。用户实测「已选风格刷新即失」稳定复现。
- **根因**：自定义主题偏好不写宿主持久文档。第一版修复用了启动后 6s/5 次再断言、第二版改成「首次 configForms ready 再断言一次」：两次都失败——宿主设置快照在启动后**还会反复推送**（仅本节当日 11:33 文件 mtime 后守护日志里 settings 相关 emit 已多次），ui-theme 的 `adopt()` 每次收到快照就把偏好覆盖回持久值，先前的 once-boot 断言一次性花光后风格即被冲掉。paint 侧另外还有「adoptedReady 后见内置值即清记录」的缺陷，把再断言依据也删了。
- **确定性修法（已验证）**：注入 `configForms`，订阅 `ctx.configForms.get('ui-theme')`，按**持久值是否变化**判定：值未变＝系统收养回声→无条件重断言；值变了＝用户(或其它端)真实选择→清记录；同时 paint 完全不再清记录（清理由唯一归属 durable 变更）。自定义选择 → 按 `theme/change` 写 `localStorage 'dsh.style-switcher.v1'`。本机桌面端实测：选像素→⌘R 后 4s/15s/30s 三次截图均保持；用户自己选的赛博跨刷新依然存活（诊断行 `theme=style-cyber rec=style-cyber settings=ready durable=light ready=true`）。
- **可复用诊断手段**：页面底部内置 `ss-debug` 诊断行（theme/active/req/rec/settings/durable/ready 七字段），该行已留作常驻支持手段。
- **踩坑**：`cua` 裸工具 `pressKey` 只接受 `key` 且不认 `cmd+r`（Unknown key name），macOS 下用 `osascript keystroke "r" using command down` 达到刷新目的；WKWebView 偶发被该组合键引发整进程重启（KeepAlive 拉回，PID 变化）。
- **注意**：用户在并行开发多个插件（usage-stats 用量/建筑3D/最近活跃会话等已装进 profile，side panel 顺序会漂移，用 AX 索引前必须重新取快照）；勿用旧索引盲点。
