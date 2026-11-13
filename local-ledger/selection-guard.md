# 对话双击选区越界

[返回本机 dsh 台账](../LOCAL_LEDGER.md)

## 2026-11-07 · selection-guard v0.1.0

- 用户截图：双击 user bubble 后，消息、输入占位、权限、模型和底部用量同时高亮。源码未发现双击 selectAll；`ui-chat/text-interaction.ts` 与 `text-selection.ts` 只拒绝跨 source 的交互，不修正浏览器原生选区。不能仅凭截图确定 WebKit 内部异常生成路径，未将 Lexical 或桌面壳认定为唯一根因。
- 实施：独立纯客户端插件 `~/Developer/agent/dsh/plugins/selection-guard`，无需修改 packages、Lexical、Swift 壳或会话数据。仅针对正文重复点击且原生选区跨出来源的情况修复；正常原生选词保留。双击使用 caret hit-test + Intl.Segmenter 定位词语，多击或缺少 hit-test 时截回原正文范围。
- 保留：普通单击拖选、多消息跨段拖选、双击后拖动、修饰键手势、快捷键全选、交互控件、输入框编辑；选择移动到不相关区域后不强制拉回。500ms 修正窗口在下一次按键、按下、失焦或取消时终止；卸载移除样式和监听。不设置焦点。
- 选择隔离：composer 占位、操作按钮、统计 dock 同时设置标准与 WebKit 的 user-select:none；真正 editable 未设置禁选。
- 验证：12 项 jsdom 回归通过，包含截图式跨 input/stats 选区、正常词选、延后 selectionchange、跨消息拖选、双击后拖选、键盘及修饰键、三击段落、hit-test 降级、中文嵌套 span、draft/链接、源节点移除和卸载清理。实际浏览器合成页验证越界选区修正成“图片”、普通原生双击仍选“图片”、底部控件 computed userSelect=none、草稿文本不变；未在用户正在操作的真实会话中持续重复点击。截图 `.scratch/selection-guard-verified.png`，测试 `.scratch/selection-guard.spec.ts`。
- 安装：`dsh plugin --profile web add link:/Users/zjy/Developer/agent/dsh/plugins/selection-guard`，profile bundles 自动发现，Host 无重启。已打开页面可以刷新；插件页可关闭。
