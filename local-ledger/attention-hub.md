# Attention Hub / 多会话状态板（@local/multi-session-board）

[返回本机 dsh 台账](../LOCAL_LEDGER.md)

<a id="status"></a>

## 当前状态（2026-11-17）

- **宿主插件**：`@local/multi-session-board`（web profile link 装入，`~/Developer/agent/dsh/plugins/multi-session-board`）。
- **集成归属**：状态与定位集成统一由 `~/Developer/agent/attention-hub/integrations/` 维护（`install-dsh.mjs` 部署相对导入宿主），宿主只做受控包装，不反向依赖 Attention Hub 内部。
- **只读接口**：`/attention-sessions` 返回运行态、待人工 Remote 请求与明确 turn/end 原因，约 5.4 KB / 热读约 2 ms，替代约 677 KB 的全量会话列表；保留 connection 身份校验、过滤子会话、缓存空闲历史读取。
- **灵动岛**：会话页 + 运行／待处理／完成未读计数；DSH/agy/Codex 状态由 Attention Hub 独立快照维护。

## 待办 / 未闭环

- Codex 审批依赖用户审核官方 Hook，目前**不能宣称完整启用**。
- 独立 SSE 定位实验在 WKWebView 页面联调时加载异常，已撤回并改用可见时串行 3 秒检查（隐藏即取消、激活立即检查）。

## 关键坑

- 定位不要走长连接：WKWebView 下 SSE 会加载异常，HTTP 轮询 + 可见性感知才稳（d1112-02）。
- 改完宿主必须经插件管理器热重载 `include:multi-session-board` 并确认恢复 active，别重启 DSH 服务。

## 明细

<a id="d1112-01"></a>

## 2026-11-12 · Attention Hub 三端会话提示

- 现有 `@local/multi-session-board` 宿主通过受控包装文件引入 `/Users/zjy/Developer/agent/attention-hub/integrations/dsh-session-status.js`，增加只读 `/attention-sessions`，读取运行态、待人工 Remote 请求和明确 turn/end 结束原因；保留现有 connection 身份校验，过滤子会话，缓存空闲历史读取。通过插件管理器仅热重载 `include:multi-session-board`，未重启 DSH、未触发业务回合或审批。真实接口约 5.4KB、热读取约 2ms，替代全量会话列表约677KB的一秒级读取；5项宿主测试通过。灵动岛增加会话页与运行/待处理/完成未读计数，DSH/agy/Codex 状态由 Attention Hub 独立快照维护。Codex 审批需用户审核官方Hook，目前不能宣称完整启用。详见 `/Users/zjy/Developer/agent/attention-hub/docs/agent-sessions.md`。

<a id="d1112-02"></a>

## 2026-11-12 · 灵动岛架构审查收尾

- `@local/multi-session-board` 的状态与定位集成统一由 `/Users/zjy/Developer/agent/attention-hub/integrations/` 维护，`install-dsh.mjs` 部署相对导入宿主、定位功能及 package files。宿主通过插件管理器关闭/启用热重载并恢复 active，未重启 DSH 服务。独立 SSE 定位实验在当前 WKWebView 页面联调出现加载异常，已撤回；最终使用可见时串行 3 秒检查、隐藏即取消、激活立即检查的 HTTP 邮箱，已实测返回原会话。Node 10 项及隔离复制测试通过；详见 [会话集成](/Users/zjy/Developer/agent/attention-hub/docs/agent-sessions.md)。Attention Hub 修复提交 `eb1a74e`、`c3bcc5e`。
