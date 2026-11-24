# 2026-10 归档 · 服务与会话故障

[返回本机 dsh 台账](../../../LOCAL_LEDGER.md)

> L2 归档层：该主题已闭环的早期原文，日期、命令与验证状态保持原貌，不随版本更新改写。
> 当前状态见 [service-incidents.md](../../service-incidents.md)。

<a id="oct26-hang"></a>

## 2026-10-26（后台无响应，采样后重启恢复）
- PID 89396 自 10-24 17:20 运行近 47 小时，CPU 87.2%，RSS 约 3.7 GiB，sample physical footprint 5.3G；3080 仍监听但本机 HTTP 10 秒无字节响应。
- 重启前核查：最近 3 分钟无 session.v3.jsonl.zstd 写入，进程无外部 ESTABLISHED 连接，仅本机前端连接。
- 采样保存于 `/Users/zjy/Developer/agent/.scratch/dsh-hang-20261026/process-sample.txt`：主线程样本均停留在 fs stat rejection 后的微任务执行，含 AsyncGenerator / Proxy 调用；与历史 OOM 栈相似，但尚不能定位具体 JS 源码或断言内存泄漏。
- 执行 launchctl kickstart -k 后 PID 25599；CPU 回落 0.4%，RSS 约 242 MiB。无认证 HTTP 401 耗时 4ms；现有 token 认证 303、带 cookie 页面 200，HTML boot manifest 存在。后台恢复；桌面如保留旧卡住状态需 Cmd+R。
- 健康检查盲点：当天 08:10 仍报告 0 项问题，现有静态日志/依赖检查不足以检测事件循环卡死，应后续补带超时的 HTTP 活性检查。

<a id="oct26-followup"></a>

## 2026-10-26 补查：受影响会话与活动检查更正
- 当前会话格式已为 `session.v4.jsonl.zstd`；此前只匹配 v3 的空闲检查范围不完整。补扫今日 v4 事件：重启前最后事件为 16:22:46，仍早于诊断/重启超过 3 分钟，但以后必须兼容 v4，不能沿用 v3 文件名。
- 「知识图谱一键拓展流程」`session-fd1524b4-2ec0-4348-aae7-da1863f675a8`：16:22:40 第 5 回合第 106 步结束为 interrupted；此前 grep 已正常退出，正在收尾更新 B07 交付文档。
- 「省钱季卡会员权益改图」`session-ee78eaec-914f-46ac-b167-c3009c02e45c`：16:22:46 第 1 回合第 3 步结束为 interrupted；此前两份案例 read 与 read_image 均已返回。重启后 16:31:16 有用户“继续”与 turn/start。
- 「知识图谱创建接口设计」16:21:55 已 completed；相关两个部署/复验子会话分别于 16:17:42 / 16:20:03 completed。
- 可以识别中断会话，但没有证据将主线程异常归因到其中某一个；interrupted 事件本身不说明中断来源，原生采样亦不含 session ID。
