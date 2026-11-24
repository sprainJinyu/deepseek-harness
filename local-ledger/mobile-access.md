# 移动端与远程访问（Tailscale / Remote / 手机链路）

[返回本机 dsh 台账](../LOCAL_LEDGER.md)

<a id="status"></a>

## 当前状态（2026-11-19）

- **基线方案（2026-10-10，仍生效）**：Tailscale Serve 监听 `:8443` 反代 `127.0.0.1:3080`，由 Tailscale 托管 Let's Encrypt 证书终结 TLS（移动端 PWA 全屏要 HTTPS）；登录 Cookie `Max-Age=31536000`（365 天）；`~/.local/bin/dsh-web-service` 追加 `--trusted-host` 放行 Tailscale 域名与私网 IP；`dsh-qr`（`~/Developer/agent/bin/dsh-qr`）出终端二维码。443 已被其他服务占用，端口不能省。
- **Remote**：0.6.4 已恢复启用，桌面 Remote 页面正常；手机安装与配对**未完成**，见 [service-incidents.md](service-incidents.md#nov09-remote-go-upgrade)。
- **广州自建 DERP 已上线**（2026-11-19）：腾讯云轻量 `43.139.150.81`（tailnet `derp-gz`），ACL `derpMap` Region 900 `cn-gz`，DERP 走 TCP 8443 / STUN 3478，证书由 `tailscale cert` 的 DNS-01 代签（免域名、免备案）。Mac `netcheck` 到 `cn-gz` **14.8 ms**（原 hkg 449 ms），手机自动从 `relay "hkg"` 切到 `relay "cn-gz"`。工程与重装脚本：`~/Developer/agent/derp-deploy/`。
- **蜂窝吞吐仍未解决**：11-19 蜂窝实测（5G、3–4 格）隧道下行只有 **18.3 KB/s（150 kbps）**，45 s 连续采样；`tailscale ping` 24–238 ms 抖动、外层 TCP 重传 2.5%、仍 `direct connection not established`；同机家宽到 DERP 仅 9 ms。`tailscale status` 侧也确认无 `CurAddr`（纯中继）。VPS 出口 scp 实测 ≈ 3.8 Mbps，故**瓶颈不是带宽上限**。
- **Caddy 网关层**（2026-11-19，`~/Developer/agent/dsh-gateway`）：`tailscale serve 8443 → 127.0.0.1:3081(Caddy) → 3080`，zstd 压缩 + `/assets/*`、`/plugins/*` immutable。实测 vendor.js 298,903 → 272,220 B、插件合集 1,648,002 → 1,435,174 B（−13%），首屏 2.7 MB → 2.35 MB。HMR 的 SSE 通道 `/plugins/events` 已排除（`no-store`、不压缩）。已知边界：Caddy `header_down` 不能按 status 过滤，`/assets/*` 的 404 也吃 immutable（文件名带哈希，影响仅限升级瞬间）。
- **仍未真机闭环**：以上全部是 Mac 侧 + 广州节点侧观测；手机浏览器端到端首屏耗时没有证据。11-08 的「域名/DNS/浏览器路径」嫌疑迄今既未证实也未证伪。

## 待办 / 未闭环

- **蜂窝 18.3 KB/s 的根治**：①家宽开 IPv6（手机 5G 有公网 v6，两端都有 v6 时可打洞直连，需同时放开 Clash `ipv6` 与 TUN v6 路由）；②手机改走广州节点公网反代（Caddy 已在位，缺域名 + 证书，且受 VPS 出口约束）。两条都待用户拍板。
- `derper` 从 8443 换 443 的 QoS A/B 未做（VPS 443 目前空闲）。
- 手机真机端到端首屏时间未测：需用户在手机上计时或做一次 10 MB 下载，Mac 端只能观测隧道字节数。
- Caddy 建议把 `@static` 收窄到只 `/assets/*`：`/plugins/*` 的 immutable 本就是 DSH 自带，收窄可顺带消掉 `/plugins` 404 被长缓存的风险。

## 关键坑

- 不要把「本机 curl 通过」写成「手机全链路验收」。
- Tailscale Personal 限非商业使用；iOS/Android 同时只能启用一个 VPN。

## 明细

<a id="mobile-access"></a>

## 2026-10-10（手机移动端远程访问方案落地与 365 天持久免密改造）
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

<a id="d1106-01"></a>

## 2026-11-06 · 手机经 Tailscale 访问 8443 卡顿诊断

- 手机 peer 无直连端点，全部走 `relay "hkg"`，`tailscale ping` 实测 446–1352ms/包，故 HTTPS+WS 首屏近乎不可用。本机侧 NAT 友好（`UDP: true`、`MappingVariesByDestIP: false`、`1.104.5`），macOS 防火墙关闭、无 exit node。关键嫌疑：Clash Verge（root 跑的 verge-mihomo，utun4/198.18.0.1）把 0.0.0.0/0 拆段全部纳入 TUN，路由表仅 `100.64.0.0/10` 归 tailscale utun7，因此 DERP 探测与 hole-punch 探测都经代理出口——netcheck 显示广东电信出口「最近 DERP = lax 159ms、hkg 210ms」即其指纹。待验证：临时关闭 Clash TUN 后复跑 `tailscale netcheck` + `tailscale ping 100.95.45.42`，若转 direct 且 hkg 降至几十 ms，则在 Clash Merge 配置永久排除 Tailscale（`tun.route-exclude-address: [100.64.0.0/10]` + DERP 直连规则）；若仍 relay，则为手机侧运营商 CGNAT/华为后台冻结，需放行 Tailscale 自启动与后台活动。证据：`tailscale status --json`、`tailscale netcheck`、`netstat -rn -f inet`、`tailscale serve status`（8443→127.0.0.1:3080）。
- 2026-11-06（续）· 手机 relay 卡顿：已定位并下配置修复，待重载生效。用户确认此前已在 Clash Verge 全局 Merge 放行 Tailscale，但只排了 `100.64.0.0/10`（虚拟网段），**未排除 DERP 中继本体**，实测 `route -n get 103.6.84.152`（hkg）仍为 `utun4/198.18.0.1`，因此 Mac 上报给控制面的公网地址是代理出口，洞永远打不成（peer `Addrs: None`、`Relay: hkg`）；同时 `prepend-rules` 的 `AND,((NETWORK,udp),(DST-PORT,443)),REJECT` 把 DERP-over-UDP 打成 TCP 中继，蜂窝链路上队头阻塞放大卡顿。次要点：Merge 写 `stack: system`，运行时 `/configs` 实际是 `gVisor`（被 UI 覆盖），gVisor 下 DIRECT 不保留源端口，故进程类规则 `PROCESS-NAME,...,DIRECT` 对打洞无效，只有 IP 层 `inet4-route-exclude-address` 可行。改动：`~/Library/Application Support/io.github.clash-verge-rev.clash-verge-rev/profiles/Merge.yaml` 增 6 个 DERP /24（hkg 103.6.84/205.147.105、lax 192.73.244/208.111.40、sfo 192.73.252/208.111.34）到 `inet4-route-exclude-address`，并在 UDP:443 REJECT 之前插入同 6 段的 `IP-CIDR,...,DIRECT,no-resolve` 兜底；DERP 网段取自 `https://controlplane.tailscale.com/derpmap/default`（现网多为 Cloudflare/Hetzner /26，会漂移，必要时需定期刷新）。ruby YAML 校验通过。Verge 无 profile 文件监听（verge.yaml 无 monitor 项），需手动「重启内核/重载配置」；重载后验收：`route -n get 103.6.84.152` 应为 en0、`tailscale netcheck` hkg 降至数十 ms、`tailscale ping 100.95.45.42` 出现 direct、`tailscale status` 手机行不再显示 `relay "hkg"`。手机在同一家用 WiFi（Mac 172.31.20.167/24）却仍无 LAN 直连，`172.31.0.0/16` 本已排除，需继续查 AP 客户端隔离或华为后台冻结 Tailscale UDP。
- 2026-11-06（再续）· 更正上一条的落点：`profiles.yaml` 中订阅 `RDSCU7KMI5lk` 的 `option.merge: mwwvhzLycUDG`，**订阅级 Merge 在全局 Merge 之后应用且列表整体覆盖**，故先写入全局 `Merge.yaml` 的 6 个 DERP /24 被订阅级文件的 5 条旧排除段压掉，实测用户「重启内核」（verge-mihomo 新 PID 90085，01:26:01，说明重启会重渲染 runtime config）后运行时 `inet4-route-exclude-address` 仍为 5 条、`route get 103.6.84.152` 仍 utun4。已把同样的两处改动落到真正生效的 `profiles/mwwvhzLycUDG.yaml`（排除段 5→11 条；UDP:443 REJECT 之前插 6 条 `IP-CIDR,...,DIRECT,no-resolve`），ruby YAML 校验通过；`Script.js`/`sHm9UT1fjZ75.js` 未触碰 tun/rules，无二次覆盖风险。新增旁证：重启后 `tailscale netcheck` 由 `MappingVariesByDestIP: false / 58.250.132.162:57399` 变为 `true / :1044`，即同一公网 IP 对不同目的地呈现不同端口——mihomo 按目标另开 socket 重发包的指纹，等价于对称 NAT，洞打不成；而 tailscaled 本身稳定绑 `udp *.41641`。待用户再次重启内核后验收：排除段应为 11、`route get` 应转 en0、hkg 延迟应显著下降、`tailscale status` 手机行应脱离 `relay "hkg"`。
- 2026-11-06（热改结论）· 排除段无法用 mihomo API 热生效：脚本 `.scratch/ts_derp_hotfix.sh` 先快照 `/configs`，再以保留 `device/stack/dns-hijack/auto-route/auto-detect-interface/gso-max-size/inet4-address` 的完整 tun 段 `PUT /configs`（5→11 条），返回 **HTTP 204 但运行时 `inet4-route-exclude-address` 仍为 5 条**，即 verge-mihomo v1.19.32 对 tun 路由排除字段的更新被忽略；脚本已按预案回滚（rollback 204），运行态无残留。结论：磁盘 Merge 改好后**只能靠 Verge 重新渲染 runtime config**（重启内核，或切一次 TUN 开关）才生效。unix socket `/var/run/clash-verge-service/users/501/verge-mihomo.sock` 对本机用户免鉴权，可 GET/PUT，仅作诊断用。
- 2026-11-06（Magpie 接 DSH）· DSH 增量接入 Magpie 订阅网关：`~/.dsh/profiles/web/cordis.patch.yml` 的 `llm-pi-ai providers` 末尾新增 `magpie` provider（`api: anthropic-messages`、`baseURL: http://127.0.0.1:3425`、`headers: Authorization: Bearer magpie`，参照 `local-mlx` 的 headers 免 apiKeyEnv 先例），暴露 3 模型：`codex/gpt-6.1-sol`(ctx 500k)、`grok/grok-4.7`(ctx 256k，注意网关口径)、`antigravity/gemini-3.8-flash`(ctx 1048576)；`top-zjy`/agent-default-model 零改动，**需 dsh-restart 生效（用户自行定时）**。gateway `/v1/messages` 三模型实测流式+thinking 正常。⚠️ 关键坑：gemini-3.8-flash/-tiered 被 Google **geo-block**（"User location is not supported"，模型级非账号级；同 provider claude 通道不受限）——归因于"美国 F"节点出口 `85.239.239.236/237` 在 Google IP 库判为法国（与 Google 同意页 loc=FR 吻合）；实测 `美国 G`(204.13.155.100 LA)、`美国 A`、`日本 A`(104.28.243.105 CF) 三节点 PASS。处置：Proxy 组暂钉美国 G（当前已可用，store-selected 持久），并在订阅级 Merge `mwwvhzLycUDG.yaml` prepend-rules 顶部钉死 `cloudcode-pa / daily-cloudcode-pa.googleapis.com → 美国 G`，**待用户重启内核生效**（届时 Proxy 组可自由切回低延迟节点）；ruby YAML 校验通过。magpie 侧：codex/grok/zcode 自动检出，antigravity 由 `magpie accounts import antigravity ~/.gemini/jetski-standalone-oauth-token --yes` 复用 CLI 凭证（ac2 zhts2011 小号，Google 有外用封号风险提示，用户接受）；antigravity 目录需 `magpie provider models antigravity` 从 Google 实时拉取（models.dev 精选缺 3.8）；此前曾把 antigravity/opencode/grok 三个 agent 接管后又按用户要求全部 `default` 还原——**本机各 app 保持原生直连，仅 DSH 经 magpie 取订阅**。
- 2026-11-06（Magpie 红点与对话框缺模型排障）· 两症状同根因，均非 Magpie 网关健康问题（3425 实测免鉴权、chat 正常、模型列表完好）。①红点＝`settings.yaml` 声明 `apiKeyEnv: MAGPIE_GATEWAY_KEY` 而该引用解析不到（`ModelsSection.tsx` `credentialMissing` 分支）；②对话框缺模型＝`llm-pi-ai/adapter.ts:295-304`：`resolveApiKey` 抛 `MISSING_CREDENTIAL` → `listModels` 返回空数组 → `buildModelCatalog` 按 `models.length>0` 过滤整组。**自定义声明路由必须能解析凭据引用，对话框才会出现它的模型。**深层事故：`~/Developer/agent/bin/dsh-grok-token-sync` 旧实现按物理行替换 `GROK_BUILD_ACCESS_TOKEN`，而 credentials-local 把长 JWT 写成多行折叠双引号标量（30–42 行），替换后留下孤立续行 → 整份 `~/.dsh/.credentials.yaml` 非法 → 用户 UI 保存 key 被 `credentials/set` 拒绝（BAD_INDENT line 31）、describe 全挂。处置：删 31–42 孤立块（备份 `.credentials.yaml.bak-20261106`，第 30 行新 token 914 字符完好）；重写 `sync_credentials` 为标量范围感知替换（双/单引号逐字符扫描至闭合、块标量按缩进消费、未闭合即 bail 不写、temp+os.replace 原子写、权限保留），6 例单测绿（`.scratch/test_grok_sync.py`）；向 `refs` 插入 `MAGPIE_GATEWAY_KEY: local`（网关不强制鉴权，占位值仅为可解析；Magpie 若日后启用网关密钥需换真实值），JS yaml 复验 0 错误、宿主日志无 credentials 报错。**教训：外部工具改写 credentials-local 维护的 YAML 必须按标量范围替换，严禁单行文本替换。**另记：cordis.patch.yml 的 `magpie`（anthropic-messages、Bearer 头、待重启生效）与 settings.yaml 的 `magpie`（openai-completions、MAGPIE_GATEWAY_KEY）**同 id 重叠**，重启生效后将由 patch 覆盖注册，二者应择一清理，避免下一个排障谜题。补充定性：`dsh-grok-token-sync` 为用户手搓的自有工具（目的：DSH 借用 Grok OAuth 的 token 保鲜），与 Magpie 无关。Magpie 双卡片设计核实：DSH provider 条目 1:1 绑协议（单 `api:` 字段 + 路由 id 唯一），注册按网关 `native_endpoints` 分组——11 个 antigravity 走 openai-completions、16 个 codex/grok 走 openai-responses；实测交叉调用两端点均 200（网关双向适配，响应可见 `chatcmpl-resp_` 转换痕迹），物理上可合并为单路由，但非原生端点要过一层协议转换、保真度存疑，建议保持两条，界面歧义可改 displayName 消解。
- 2026-11-06（Magpie 双卡片改名与防回收）· 按用户要求删净 cordis.patch.yml 的 magpie/magpie-responses 双镜像块（备份 `cordis.patch.yml.bak-20261106`），settings.yaml 改名 magpie-gemini（11 completions）与 magpie-gpt/grok（16 responses；id 为合法键名 `magpie-gpt-grok`，斜杠不能进 id）。**重大发现：删 patch 块触发了 magpie 的 reconcile——它认定「用户不再用 magpie 路由」，两次（10:21:39、10:27）把 settings.yaml 整个清成 `{}`**（magpie 二进制串：“magpie no longer gives dsh: a session there fails with no such configured model”）。解法：从备份重建并剥离 magpie 归属标记（`# magpie: points at magpie's local gateway...` 注释行 + 旧 id magpie/magpie-responses），条目转为纯用户所有，60 秒观察未再被回收（27 模型全在）。重建脚本 `.scratch/rebuild_dsh_settings.py`（幂等可重放）。知会：老会话若钉在旧 id magpie 会回落默认，需重选；今后若在 magpie GUI 重新接管 DSH，magpie 只会写它自己的旧命名两条，届时删掉用户自有这两条以免三卡并存。`MAGPIE_GATEWAY_KEY: local` 凭据保留，红点应转绿。
- 2026-11-06（验收 09:11）· DERP 排除已生效并实测。生效路径：夜间未手动干预，运行时 `inet4-route-exclude-address` 由 5 → 11 条（`route -n get 103.6.84.152` 转为 `en0`），推断由订阅 `option.update_interval: 1440` 的定时刷新重渲染触发；再次确认「重启内核」不重渲染、只有「更新/编辑保存订阅」才重渲染。机制验证三件套：mihomo `GET /connections` 60 条活动连接中命中 DERP 网段 **0 条**；`new contact via=derp` 由昨夜 329 次/小时降至 11 次/20 分钟（约 20 倍）；`CreateEndpoint error …:8443 connection was refused` 近 20 分钟 **0 次**；`MappingVariesByDestIP` 回到 false，观测公网地址 `58.250.132.162:54246`（即 tailscaled 真实 NAT 映射，端口漂移问题消失）。但延迟未降：`tailscale netcheck` hkg 207.9ms、lax 166ms，`tailscale ping 100.95.45.42` 仍 `via DERP(hkg)` 423–466ms、`direct connection not established`。根因转为运营商国际出口：`traceroute 103.6.84.152` 前 4 跳均为广东电信（172.31.20.1 → 172.31.200.3 → 58.250.132.161 → 120.80.145.29，3–5ms），第 6 跳进入 219.158.6.245（联通 169 国际骨干，34ms），说明广东电信到香港 DERP 走的是绕行国际出口，纯网络路径就要 ~200ms，与本机代理无关。09:11 时段手机大概率已离开家用 WiFi，蜂窝 CGNAT 下打洞失败属预期；Mac 无公网 IPv6（`en0` 仅 fe80 链路本地，Clash `ipv6: false`），故 IPv6 直连路径也不可用。后续可选根治：①手机回家用 WiFi 复验 LAN direct（配置障碍已清）；②国内 VPS 自建 DERP（预期中继 RTT 降到数十 ms）；③向电信开通并转发 IPv6（两端公网 v6 时打洞成功率最高），需同时放开 Clash `ipv6` 与 TUN v6 路由。

<a id="d1108-01"></a>

## 2026-11-08 · 轻量手机聊天端可行性调研

- 独立只读 RPC／WebSocket 验证列表、历史、状态和 follow 重开；现有全量列表458条约523KB。建议独立网页＋同进程适配插件，审批／重连／自定义交互需专项验证；未改会话、未触发模型、未部署。[完整调研](/Users/zjy/Developer/agent/dsh/research/mobile-chat-feasibility-2026-11-08.md)。

<a id="nov08-mobile-access-recheck"></a>
## 2026-11-08 手机远程替代方案复核

- Remote 云端账密注册需邀请码，改查现有 Tailscale + DSH Web，未安装新软件或改动服务。
- 实时 `tailscale status --json`：BackendState=Running，Mac 在线、Health 无告警；现有 Android/华为设备记录当时离线。`serve status` 仍保留 HTTPS :8443 → 127.0.0.1:3080；443 转发其他服务，不能省略端口。
- 通过既有 HTTPS 域名实测：匿名401，当前 DSH token 登录303，签发 Max-Age=31536000 cookie；带 cookie 首页200且有插件 bundles；带 Origin 的只读插件控制接口200 / ok=true；同 Cookie/Origin 的 /api/remote.mux WebSocket 握手成功。未创建/变更会话或触发模型请求。
- 探针保存在 agent/.scratch/check-dsh-tailscale.mjs 和 check-dsh-tailscale-ws.cjs，不输出 token/cookie。手机蜂窝网络、实际输入与后台恢复尚未实测，不能把本机验证写成手机全链路验收。
- 官方文档确认 iOS/Android 同时只能启用一个 VPN；Tailscale Personal 当前限非商业使用，工作用途需另核套餐。RustDesk 可用设备ID/密码公共服务器方式（Mac需屏幕录制/辅助功能权限），属于整个桌面控制；Cloudflare 固定域名 Tunnel 需账户/域名，Quick Tunnel 适合临时测试。未部署这些替代方案。

### 2026-11-08 20:38 手机真实链路出现异常

- 用户启用华为手机 Tailscale 后，手机 Online=true/Active=true，已有字节交换；位于其他地方 Wi-Fi，用户明确页面报连接断开或超时。
- 两轮 tailscale ping：前轮出现两次超时，随后 DERP(hkg) 529/561ms；第二轮持续 DERP(hkg)，约569–1368ms，CLI明确 direct connection not established。已证实当时真实链路中继与高延迟，尚不能单凭 ping 判定浏览器超时唯一原因。
- 本机认证 WebSocket 再测成功。主页面两大插件合集包解压7.32MB+4.92MB，gzip估算约1.76MB+0.96MB；不是两个独立插件，也未证实大包导致全部故障。现有静态包 gzip、immutable缓存已启用，不应盲目删除插件。
- Clash当前生成配置已存在Tailscale进程、41641/3478与100.64/10直连规则；未据此保证所有流量正确，也未修改全局网络或重启DSH。下一步让手机切蜂窝网络作A/B，对比是否建立直连和页面结果。

- 用户切到蜂窝网络后仍 loading。切换后第二轮4次 tailscale ping全部超时（20:41）；手机状态仍在线、CurAddr为空、Relay=hkg。14秒内TxBytes约1,681,068→1,782,156（累计计数，仅供趋势，不等于网页有效吞吐）。要求再用favicon.svg轻资源区分纯通道失败和DSH启动失败。尚未修复，不应把Tailscale建议写成已解决。

- 用户确认同域名 favicon.svg 也持续加载/超时。进一步检查：手机路由100.64/10指向Tailscale utun7；Clash实际运行API显示tun排除100.64/10，未看到Tailscale被代理连接；不能仅凭配置宣称全面排除冲突。
- 为隔离DNS/TLS，临时新增 `tailscale serve --bg --http=18080 http://127.0.0.1:3080`，仅tailnet可达，无Funnel；Mac访问 http://100.67.109.28:18080/ 约2ms收到404（测试只看是否返回文字，不作认证成功依据）。已请用户手机测试，不要求输入凭据。原443/8443转发未变。测试后应执行 `tailscale serve --http=18080 off` 移除该临时入口。

- 用户手机访问IP:18080很快收到404；访问同端口域名时报告浏览器“联通性网站测试成功，网络连接正常，网站暂无响应”。这不是DSH成功响应，证据指向域名访问路径（DNS或浏览器行为），尚未证明DNS为唯一根因；此前仅凭中继延迟归因不足。临时18080入口已关闭，原443/8443保留。后续需在手机确认Tailscale DNS与浏览器，Mac端不能代改手机设置。

### 手机启动插件负载复核

- 用户观察手机偶尔加载出来、刷新又无响应，提出插件/内容过多假设。首页真实src/href中3个插件合集共引用89个模块（不等同89个独立功能插件，可能包含重复/bootstrap），其中两包解压7,315,712及4,920,665字节，gzip估算1,764,667及964,404字节。4秒间隔两次首页插件URL一致；响应immutable一年缓存，未发现该短窗口内rev持续变化。
- 当前源码packages/client/web/src/boot.ts等待prefetchImmediateTier、bootClient后才mountClient；boot-client.ts为所有manifest.plugins创建/启动entries，await loader.await后审计全部active。存在插件导入/初始化阻塞首屏的机制，但源码机制及Mac侧体积测量不等于定位手机单一根因。手机缓存命中、JS执行/长任务、失败请求与具体插件耗时仍缺证据。
- 未删除插件、改profile或重启。建议下一步手机启动阶段诊断与客户端精简A/B，保留现有服务端工具及会话；暂不把购买中继作为已证实修复。

<a id="d1119-01"></a>

## 2026-11-19 · 广州自建 DERP + Caddy 网关落地，蜂窝吞吐成为新瓶颈

- 背景：11-08 定位到手机经 hkg 中继 446–1368 ms，「绕道海外」是延迟主因；11-19 自建广州 DERP 上线后中继延迟降到 14.8 ms，手机自动切到 `cn-gz`，通篇不复核的「域名/DNS」嫌疑并未被证伪。
- 观测方法（双端对照）：Mac 侧每 3 s 采 `tailscale status --json` + `tailscale ping`；广州节点侧每 10 s 采 `ss -tni state established '( sport = :8443 )'` 与 `journalctl -u derper`。脚本与原始采样在 `agent/.scratch/mobile-cell/`（`probe.py`、`probe.ndjson`、`vps-probe.log`）。
- 实测：蜂窝（CMCC 5G，外层 IP `223.160.226.75`）外层 TCP rtt 33–70 ms、重传 2.5%、`cwnd 107` / `delivery_rate 34 Mbps` 且 **app-limited**；但手机 peer `TxBytes` 45 s 仅涨 826 KB = **18.3 KB/s**，上行同期 1.2 KB/s。首屏 bundle 与 `/api/remote.mux` WebSocket 全走这条隧道，故「能连但慢」。
- Caddy 层：`@static path /plugins/*` 曾误命中 HMR 的 SSE `/plugins/events`，实测返回 `immutable + zstd + text/event-stream`；alma-ops 已在 `@static` 前插入专用 handle，复测为 `no-store` 且无 `Content-Encoding`。压缩收益 −13%（vendor 298,903→272,220 B，插件合集 1,648,002→1,435,174 B），首屏 2.7→2.35 MB。
- 附加事实（勿再误传）：`packages/bundle/web-app/cordis.patch.yml` 里 webserver 是 `compression: gzip` + `compressionLevel: 1` + 1 KB 阈值，即 DSH **自带 gzip**；`/plugins/*` 的 `immutable` 也由 DSH 自己发。Caddy 的价值是换 zstd 与统一缓存，不是「从无到有」。
- Funnel 试验（11-19 01:15–01:30，**已回退**）：`tailscale funnel --bg --https=8443` 能开且公网 DNS 确会发布 ingress（A `208.111.34.11`/`208.111.35.209`、AAAA `2607:f740:0:3f::2f0`），但 TLS 在 ingress 被切（`TLS alert, decode error (562)` / `unexpected eof`），Mac 侧 `curl --resolve` 强制走 ingress 与广州 VPS 公网侧**双端复现**，隔 1 分钟重试一致 → 自定义 DERP（derpMap 增补 cn-gz）与 Tailscale funnel ingress 不兼容。**坑**：`tailscale funnel --https=8443 off` 会把整条 8443 serve 记录一并删掉（不退回 tailnet-only），须 `tailscale serve --bg --https=8443 http://127.0.0.1:3081` 恢复。用户拍板改走「真域名 + 广州节点反代」。
- 未完成：蜂窝吞吐根治（IPv6 直连 / 公网反代）、手机真机端到端计时、derper 443 端口 A/B。

<a id="d1119-02"></a>

## 2026-11-19 · 手机端改走公网域名直连 + 自建 Alma 中继

- 拓扑：手机 → `https://dsh.zjinyu.top:8444`（腾讯云轻量 `43.139.150.81` 上的 Caddy）→ tailnet 回源 `100.67.109.28:8443` → Mac 的 DSH。**手机端不再需要 Tailscale**，Tailscale 退化为 Mac↔广州节点的回源链路。
- 域名与证书：`zjinyu.top`（DNSPod 托管），`dsh` / `relay` 两条 A 记录指向 `43.139.150.81`；通配证书 `*.zjinyu.top` 由 acme.sh **DNS-01** 签发（`/etc/caddy/tls/zjinyu.top.crt|key`，`root:caddy 640`，续期 `reloadcmd=systemctl restart caddy`）。
- 端口策略：安全组需放通端口；实测 80/8443 通、443 被拦，故用 **8444（DSH）/ 8445（中继）** 高位端口——同时避开未备案域名在大陆 80/443 的拦截风险，DNS-01 也不依赖 80。
- Caddy 结构：`/etc/caddy/Caddyfile` 只留 global + `import /etc/caddy/sites/*.caddy`；`40-dsh.caddy`（dsh-dev）、`50-relay.caddy`（alma-ops）分文件、互不覆盖。
- **坑 1**：反代到非 443 端口且上游做 Origin 严格端口比对时，必须 `header_up Host {http.request.hostport}`；默认 `{host}` 丢掉 `:8444` 会让**合法 Origin 也 403**（由 Alma 交叉改 DSH 侧时抓到）。
- **坑 2**：测 DSH 的 Host/Origin 栅栏必须用 `/api/*`（`isTrustedApiRequest()` 只守 `/api` 路由）；拿 `/` 测会把 DSH 登录闸的 401 与栅栏的 403 混在一起，得出错误结论。
- **坑 3**：同一端口不能既配主机名站点又配 catch-all（`:8444`），Caddy 会建两个 listener 用 SO_REUSEPORT 分走连接，TLS 握手随机失败。另：global 里 `admin off` 时 `systemctl reload caddy` 必失败（2019 连不上），只能 restart。
- 自建 Alma 中继：`yetone/alma-relay` v1.4.0（Node 20.18，`/opt/alma-relay`，systemd `alma-relay.service`，监听 `127.0.0.1:8787`），`50-relay.caddy` 暴露为 `relay.zjinyu.top:8445`。**不要反代 `relay.alma.now`**——那只是多一跳、流量仍走境外，必须本地跑 relay 才有意义。
- 中继鉴权口径（源码核实）：桌面 `register` 帧带 `RELAY_REGISTRATION_KEY`（`/etc/alma-relay.env`，600；每次重连都带，轮换只影响桌面端）；`tokenHash = sha256_hex(token)`，而 `/c/<token>` 的 token 是 **routing token**（E2E 开启时是 connect code 的单向派生），用 connect code 原文拼 URL 必然 502。判据：`/c/` 返回 502=路由未命中，返回 **403=路由命中**但被桌面 E2E 拒绝明文（正常）。
- 已知取舍：自建中继**收不到手机推送**（APNs/FCM 密钥在官方签名方）；`/turn` 未配置，手机端实时浏览器视图在严格 NAT 下可能不通。
- 验收记录：公网无凭据 `401 + WWW-Authenticate`；带 basic_auth 正常透传 DSH；`/api/remote.mux` 矩阵——合法 Origin 401、伪造 Origin **403**、`Sec-Fetch-Site: cross-site` **403**；登录链路 token→303→首页 200（47,484 B）；假 agent 路由实证 `/c/<token>/probe` → `200 ROUTE-OK`。
- 一次性配对码（2026-11-19 09:35）：`agent/dsh-gateway/pair-service.py`（LaunchAgent `com.zjy.dsh-pair`，监听 `127.0.0.1:3082` + tailnet `100.67.109.28:3082`），VPS `40-dsh.caddy` 增 `handle /pair/* → 100.67.109.28:3082`。二维码/链接里只有一次性码（base64url，TTL 可调，用后即焚）；换码由服务端带 Host 请求 `127.0.0.1:3080/?token=…` 取会话 cookie 再 303 下发，**launch token 不再出现在任何 URL**。验收：`303 → 200 → 二次 410`，cookie 已补 `Secure`。
- 未完成：手机真机配对重扫与聊天往返复验；首屏 3.3 MB / 手机约 10 s 的体积问题仍未优化。

<a id="d1119-03"></a>

## 2026-11-19 · 回源改 SSH 反向隧道 + Mac 服务对外暴露模板

- **动机**：Tailscale 在本机与这台 Lighthouse 之间打不穿 P2P（本地 41641 → 公网映射 52665，云 NAT 做源端口改写；入站 UDP 抓包未捕获，未能证伪），回源一直被 DERP 中继限制在 ~368 KB/s。同文件同方向实测：**SSH 反向隧道（公网直连）11.2 MB/s ≈ 89 Mbps**，比 DERP 快 **30 倍**。
- **现状拓扑**：手机 → `dsh.zjinyu.top:8444`（广州 Caddy）→ `127.0.0.1:9180`（SSH 反向隧道）→ Mac 的 `127.0.0.1:3081`（Caddy 压缩层）→ 3080（DSH）。隧道由 LaunchAgent `com.zjy.gz-tunnel` 常驻（KeepAlive + ServerAlive），**Mac 从不开放入站端口**。tailnet 上游保留为 fallback（`40-dsh.caddy` 备份 `*.bak-tailnet-upstream-*`）。
- **实测收益**：首屏三件大件并发 16.6 s → **4.15 s**；最大插件包 1.44 MB zstd 8.4 s → **2.99 s**。zstd + immutable 经 Mac Caddy 仍然生效（隧道必须指向 3081 而不是 3080，否则退回 DSH 的 gzip level 1，体积多 15%）。
- **服务暴露模板**：`~/Developer/agent/dsh-gateway/INFRA-TUNNEL.md`（架构/端口表/三步接入/五个坑）+ `add-service.sh`（自动分配 918x、改 plist、生成站点文件、validate+restart、打印 DNS 待办）。
- **已接入**：`home.zjinyu.top:8444`（手机门户，静态 `/var/www/portal`，公开只放链接）、`music.zjinyu.top:8444`（`~/Music/Library`，56 首 2.3 GB，Mac 侧独立 Caddy `:3083` 只绑回环，basic_auth，**Range 206 拖动播放可用**）。
- **坑**：Mac 侧静态站点地址必须写 `:3083` 而不是 `http://127.0.0.1:3083`——Caddy 严格匹配 Host，隧道过来的 `Host: music.zjinyu.top:8444` 会被 404。
- **首屏优化（Alma 实施 / DSH 评审，2026-11-19 11:00）**：`deferClientPlugins` 配置化 deferred 档（默认 eager，名单在 profile config，53 个插件 deferred），host 侧拆 eager/deferred batch、page 侧 mount 后 idle adopt（复用 reconcile）。网关实测首屏 **3.27 MB → 1.57 MB（−52%）**，并发拉取 4.15 s → 3.83 s（时间收益小，因为瓶颈已转向广州节点出口带宽）。287 个客户端测试由 DSH 侧独立复跑全绿。评审为「有条件通过」，三项遗留转 backlog（门槛按实测口径重定、HMR+deferred 补测、deferred 的 slot 贡献清单）；真机验收由用户确认体感达标。
- **未闭环 / backlog**：①手机下行仍受广州节点出口 4 Mbps 约束（升带宽是最有效的下一步）；②首屏 shell 555 KB 硬底需动构建层（vendor 拆包）；③deferred 会在 idle 后一次拉 1.5 MB（应改为按需）；④`strictPending` 冲突时是白屏，应降级为全量 eager；⑤`add-service.sh` 的 5 条硬伤与 `authorized_keys permitlisten` 收紧归 alma-ops，待互验。
