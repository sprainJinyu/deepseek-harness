# Grok 周限额插件

[返回本机 dsh 台账](../LOCAL_LEDGER.md)

以下为本机台账记录。日期、命令、结论与验证状态保留记录当时的语境。

<a id="v0-1-0"></a>

## 2026-11-04（grok-quota v0.1.0：输入栏 SuperGrok 周限额入口）
- **源码**：`/Users/zjy/Developer/personal/dev-playbook/agents/general-agent/dsh-plugins/grok-quota/`（link 装入 web profile，行 `grok-quota`）。
- **面**：`conversation.composer.dock` id `grok-quota` order 2，仅 `modelSelection.next.provider === 'grok-build'`（无会话记录时回退 `agentDefaultModel`）时显示「周限额」。点开才 `GET /grok-quota`，宿主读 `~/.grok/auth.json` 打 `cli-chat-proxy /v1/billing?format=credits`，票据不下发。401/403 报登录过期，不显示 0%。
- **实测（11-04 15:20 左右）**：`/grok-quota/default` = grok-build/grok-4.7；周池整账号 32%、Grok Build 30%、Chat/Tasks 各 1%，周期止于 2026-11-04T17:00:36Z（上海 11-05 01:00）。活客户端 dock 已有该 occupant 且 active。未做肉眼点击面板。
- **点击即消失**：点开第一帧 `loading` 仍为 false、`rows === null`，对 null 调用 `flatMap` 抛错，槽位条目 abdicate。已改成无数据时只画「正在查询…」。client.js 由 client-hmr 按 mtime 热替换。

<a id="composer-position"></a>

## 2026-11-05（Grok 周限额入口移到 Codex 配额旁）
- 用户反馈 Codex 订阅插件在模型选择器旁的位置更顺手。确认它注册在 `conversation.input.right`，id `codex-subscription-quota`、order 15；Codex 配额按 Codex provider 显示。
- Grok 入口从 `conversation.composer.dock` 移到相同 `conversation.input.right`，order 14（紧邻并排且在前）；继续只在 `grok-build` 时呈现，点击仍实时 GET `/grok-quota`，没有后台轮询。按钮采用同一紧凑 28px 输入栏控件尺寸。
- **验证**：`node --check client.js/index.js/billing.js` 通过，billing 5/5 tests 通过；live Slots 查询显示 `grok-quota` order14 与 `codex-subscription-quota` order15 均 active。当前 DSH 桌面截图确认「周限额」已在输入栏模型选择器左侧显示。
