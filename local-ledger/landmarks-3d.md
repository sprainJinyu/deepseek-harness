# 建筑 3D 插件

[返回本机 dsh 台账](../LOCAL_LEDGER.md)

以下为本机台账记录。日期、命令、结论与验证状态保留记录当时的语境。

<a id="initial"></a>

## 2026-11-03（世界著名建筑 3D 插件落地：@local/landmarks-3d，侧栏入口 + 四建筑 WebGL）
- **诉求**：左侧边栏入口插件，3D 展示埃菲尔铁塔、长城、紫禁城 + 自选泰姬陵；完全离线（无外部模型/网络）。已装入 web profile，HMR 直推（用户桌面 dsh 与 Chrome 侧栏均现「建筑 3D」入口，未刷新页面）。
- **源码**：`/Users/zjy/Developer/agent/dsh/plugins/landmarks-3d/`（与 style-switcher 同级；包 `@local/landmarks-3d@0.1.0`，零 npm 依赖，host 半区 no-op；`scripts/vendor-three.mjs` 生成 `client.three.js`，three MIT license 随包 `assets/THREE-LICENSE.txt`）。
- **核心机制核查（0.2.1-rc.5 源码事实，通用可复用）**：
  1. 浏览器侧加载第三方库正路 = **包内动态 chunk**（`dsh.client.external` 只指模块表/图条目，种子词见 `packages/client/web/src/seed.ts`，无 three）。chunk 命名须匹配 `^client\.[A-Za-z0-9][A-Za-z0-9._-]*\.js$`（禁 `client.node.*`），与 `client.js` 同目录；chunk 文件开头 `window.__ModuleLoader__.load({ id: '<pkg>', chunk: 'client.X.js', factory })`；入口 `require.async('./client.X.js')`。URL 恒 = `/plugins/<pkg-id>/client.X.js?rev=<row.rev>`；**row.rev 由 client.js 的 mtime/ctime/size 哈希导出——单独改 chunk 不换 rev**，须连带 touch client.js 或重启守护。服务端按 URL 精确匹配后读 `dirname(clientPath)+fileName`（`packages/client/modules/src/index.ts:1100-1151`），未广告路径一律 404。
  2. three UMD 版至 **0.159.0** 为止（r160 移除 build/three.{js,min.js}；`examples/js` 早于 r148 已删，OrbitControls 不可用）→ 固定 vendor `three@0.159.0` + 手写迷你轨道控制器（rot/dolly/pan/双指 pinch/autoRotate，~80 行）。
  3. 侧栏入口范式（同 style-switcher/schedule/session-favorites）：`sidebar.panellist` 注册 `{id:'landmarks', order:20, label:()=>t(...), locale:NS}` + Icon 组件拿 ownerProps `{size,active}`；`main` keyed `{key:'landmarks'}`；宿主按钮自管选面板（勿拦截点击，拦截反而要自接 `layout.selectPanel`）。面板 key 与 panellist id 同串即被宿主配对，不必与插件行 id 同名。`dsh.client.inject` 只需 `ui-layout`+`ui-sidebar`。运行时文案 `ctx.locale.register(NS,{zh,en})` 直接混在 apply 体（先例同款）。
- **实现**：`client.js` = 面板 UI（标题/四建筑 chip/信息卡/自动旋转·昼夜·重置三控件/提示条，全部 `--dsw-alias-*` token，头部消费 `--dsh-frame-leading-clearance`）+ 懒加载/错误态；`client.models.js` = 引擎（WebGLRenderer+sRGB+软阴影+hemi/sun/fill 三灯、ResizeObserver、`document.hidden` 跳过+按需 rAF 渲染、setBuilding/setNight/setAutoRotate/resetView、dispose 全量回收 buffer/materials）+ 四建筑程序化建模（铁塔格构/三平台/底座拱门、连峰地形+依山城墙垛口+敌台烽火、参数化庑殿顶双层挑檐紫禁城+宫门灯笼、大理石穹顶泰姬陵+四唤礼塔+花园水渠倒影）。
- **验证矩阵**：`install_bundle` link 安装 `application: applied`（唯一 warning = ops-dispatch 既有 "load_capability" 冲突，老账）；boot 图条目 `{"id":"@local/landmarks-3d","rev":"0b8dcd3fd729","inject":["@deepseek-ai/dsh-client-ui-layout","@deepseek-ai/dsh-client-ui-sidebar"],"immediately":true}`；curl entry 16.5KB / models 43.9KB / three 668.6KB 全 200；客户端 slots live（panellist `landmarks` order 20 active + main key `landmarks` active，HMR 免刷新）；桌面 dsh AX `[15] AXButton "建筑 3D"` 与 Chrome AX 同款入口在真实侧栏可见；Node 冒烟 `~/Developer/agent/.scratch/landmarks-3d-smoke/smoke.mjs`（scratch venv + three/react 局部安装）：4 builder 几何全有限+包围盒合理、setNight 双向安全、入口工厂注册 rail+main、SSR 渲染含四建筑双语文案、vendor chunk 导出 THREE r159。**未做**：肉眼看 WebGL 帧——验证时桌面端跑业务会话、Chrome 被并行 agent 的 tbrowse/tappi CDP 自动化占用（tappi 单通道挂死，同 usage-stats 教训），按不扰用户原则未强点面板；**用户空闲点侧栏「建筑 3D」即验**。附：我曾按旧快照对 Chrome 点过 1 次 42 号元素（当时"DSH 本地构建"标签停在用量面板），若该标签被切到建筑面板，点侧栏「用量」还原。
- **踩坑（可复用）**：
  1. WebGL 失败路径 React stale 闭包：effect 里 onFatal 置 `setPhase('error')` 后同函数继续判断 `engine===null` 又 `setPhase('ready')` 覆盖错误态——用局部 `failed` 标志；`engine===null` 分支不再写 ready。
  2. `cua` 裸工具参数：`screenshot` 认 `windowId` 不认 format/quality；`click` AX 变体键名是 **`elementIndex`**（配 snapshotId），坐标变体需 `windowId+x+y`（`relative: true` 只能显式 true 走千分比）；AX 索引必须匹配对应 snapshotId（DOM 一变序号漂移，跨会话点错风险高）。
  3. cua 截图产物 = 会话附件 WebP，落盘 `~/.dsh/attachments/v1/objects/<sha前2>/<sha>`；文本模型可 copy 出来用 PIL（scratch venv）像素分析补盲。
  4. `Config.listConfigs` 对无 Config schema 插件显示 `status:"absent"` = 无投影配置（不是未激活）；激活依据 = 行在 + slots occupants。
  5. 已知宿主行为（沿用今日 style-switcher 结论）：rail 图标对已激活面板再点不收起；自研面板头部必须消费 `--dsh-frame-leading-clearance` 避让浮动引导按钮。
- **11-04 缺陷修复（用户反馈「进去后没法退出来」）**：
  1. 现象链：面板无退出控件（设计缺口）→ 补「← 返回对话」按钮 + 图标再点收起 → 改完 client.js 经 HMR replace 后**侧栏入口从槽位注册表完全消失**（条目 FAILED）。client-hmr replace 语义 = tearDown 旧 fiber → import 新模块代 → entry.refresh 重新 apply；apply 抛 → 条目死、注册全灭（`packages/client/modules/src/client/entries.ts:190-203`）。
  2. 根因（血泪，全插件通用）：`ctx.locale.register(NS, dicts)` **裸调**（不塞 `ctx.effect`、不持 disposer）→ 旧 fiber teardown 收不走注册 → 重新 apply 时重复注册同 namespace+locale，client-locale **直接 throw**（`locale namespace … already has locale …`，`packages/client/locale/src/client/index.ts:416`）→ apply 失败 → 条目死。session-favorites 从 v1 起就是 `ctx.effect(() => ctx.locale.register(...))`，所以它家 HMR 热编辑一直没事。**铁律：一切 `ctx.*` 注册必须 effect-owned 并保留 disposer。**
  3. 修复：① register 塞 `ctx.effect` 并 return disposer；②对「前代裸注册残留」的存量页面加回退（register NS 抛 → 注册并绑定 `NS.gen2`，不拖垮条目；下次 clean boot 自动回到 NS），页面热更即自愈、无需刷新；③面板头部显式「← 返回对话」（`ctx.layout.selectPanel(null)` 回会话视图，同收藏插件机制）；④图标点击按 active toggle（favorites 同款拦截）。
  4. 验证：冒烟加回归用例（模拟残留词条 locale → apply 不抛、走 `.gen2`、两处槽位注册齐全）；boot rev 更新后桌面端侧栏「建筑 3D」恢复 active（桌面恰被并行 style-switcher 会话重启，fresh boot 直接带新模块代）。未做桌面真实点击验证——窗口正被并行会话 CUA 实测占用（避让原则）；`selectPanel(null)` 与收藏插件已验路径同款。
