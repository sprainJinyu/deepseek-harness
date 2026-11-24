# dev-playbook 接入与会话复盘

[返回本机 dsh 台账](../LOCAL_LEDGER.md)

以下为本机台账记录。日期、命令、结论与验证状态保留记录当时的语境。

<a id="ops-dispatch"></a>

## 2026-10-19（作战台委派插件 @local/dsh-ops-dispatch 安装与踩坑实录）
- 目标：dev-playbook 工作区插件 `subagents/plugins/ops-dispatch/`（dispatch 委派工具 + Lead 危险写命令硬闸）装进 profile `web`。
- 踩坑 1（本地目录 bundle 的依赖解析）：`install_bundle` 对工作区目录是 **link 安装**，Node 按模块真实路径解析 import——插件源目录内需要自己的依赖。修法：插件目录建 `node_modules/@deepseek-ai/dsh-tools -> <checkout>/packages/core/tools` 软链（lib 产物齐全，其自身依赖在 checkout 内自解析）；dev-playbook `.gitignore` 已加 `**/node_modules/`。注意 `link:` 依赖声明救不了（pnpm 只把 bundle 链进 profile，不往源目录装依赖）。
- 踩坑 2（重复安装）：激活失败后直接重跑 `install_bundle` 报 `already-installed`；正确循环 = `remove_bundle` → `install_bundle`（均 live 生效）。
- 踩坑 3（值 schema）：defineTool 的 output 值 schema 中嵌套对象必须显式 `additionalProperties: true|false`，否则 JsonSchemaError 拒绝激活（错误文案给到属性路径）。
- 关键 API 契约（以后照抄）：宿主插件 `export function apply(ctx, config)` + `export const inject=['agents','agentTeams','tools']`；scoped 工具经 `agent.ctx.tools.register(defineTool({...}))`，逐 agent 挂 `ctx.on('agent/created')`；硬闸 `ctx.tools.guard(execution => string | undefined)`，execution={name,args,agent}；孵化 `spawnTeammate(agent,{name,description,prompt:[{type:'text',text}],context:'fresh',provider:'spawn',signal})`；身份判定 `tryMembership(agent).role === 'lead'`。
- 验证：行 `include:ops-dispatch` active、application: applied、0 warnings；dispatch 工具与硬闸**仅新会话生效**（现有会话保留旧插件修订，需新会话冒烟）。
- 参考实现：`packages/experimental/tool-agent-team/src/index.ts`；插件清单规范：`packages/preset/agent-preset/skills/cordis-plugin-development/references/host-plugin.md`。

<a id="dispatch-consolidation"></a>

## 2026-10-28（dev-playbook 委派入口收敛与运行态验证）
- 自写 `subagents/plugins/ops-dispatch` 升至 1.2.0：旧 dispatch 仅返回工具／主会话入口；工作台会话从 CALLING.md 的短段注入委派判断系统提示，其他目录不注入。固定操作直调，先消歧，独立任务有收益时再委派；原生 Team API、模型、账号、数量与上下文配置不改。
- 真实宿主发现旧接口记录已过期：tools.guard 读取 `execution.arguments`，不是旧台账所写 `args`。已修；此前替身沿用旧字段，不能证明真实执行拦截有效。
- 本机 composed web 配置显示：顶层直式 subagent 已禁用，但 standard 等预设内部仍注册 subagent／subagent_fork；当前内置提示依可见工具动态生成，不应把历史工具名一律归因于旧上下文。
- 9 项针对性测试通过；经 dsh web + 临时 overlay 的真实 Loader／standard 预设验证：系统提示含统一规则（385 字符，位于 Team 说明之前），旧专员名被真实工具管道拒绝，独立协作工具保留，最终验证 0 模型步骤。首次失败探针曾产生一个隔离子会话（1 步、1128 输出 token），已终止；后续探针加入兜底阻断。证据与备份位于 dev-playbook/.scratch/dsh-delegation-policy-20261028/。
- 主力实例切换须观察空闲：近期无 journal 写入且无外部活动连接；本轮不强杀活跃任务。最终切换结果回写 dev-playbook 的 DSH孵化入口核对。

- 2026-10-28 后续启用结果：空闲切换已完成，主力 PID 19446 → 31998，原认证 HTTP 200、boot manifest 正常；切换前无活跃会话／步骤／待处理调用，近 3 分钟无写入且无外部连接。最终记录：dev-playbook/ops/07-架构与知识/DSH空闲切换结果.md。

<a id="sourcegraph-502"></a>

## 2026-10-28（业务排查会话复盘：源码 502 与重复调用）
- 核查 session-6a1494ff-920f-4cc0-8bdc-a1c3e8f09ed5 至 seq 499：首条请求到根因约 21 分 52 秒，57 个模型步骤、76 次工具调用，无 subagent／Team 孵化。不能把本例慢因继续归结为委派。
- code-search 的 Sourcegraph 请求用 sys.exit，而 read／repos／status 外层只接 Exception，造成回退与独立诊断失效。工作台脚本现已修：read 直接 GitLab，HTTP 错误可捕获，status 报两项且故障退出 1；6 项回归通过，实际指定分支文件 328 ms 读到，Sourcegraph 同时仍 502。
- 会话还将 trace ID 当环境号、混淆部署分支与构建提交、猜结果文件名、重复执行明确 SQL_BLOCKED 的 USE 查询。CALLING 短段补失败停止和证据精度，根入口明确需要源码才查版本；当前插件每次组装读取该段，不改 DSH 源码／账号／profile，不重启活跃主力进程。
- 详情与覆盖限制：dev-playbook/ops/07-架构与知识/案例复盘/2026-10-28-DSH源码读取502与重复排查.md。业务写库、修代码和部署仍由原会话处理，本次没有接手执行。

<a id="scene-logs"></a>

## 2026-10-28（场景日志 Skill 接入与零模型验证）
- dev-playbook 生产／测试子目录分别挂 prd-log-data-query／test-log-data-query，固定环境脚本共用查询核心；DSH 默认 Git 根发现不变，场景通过 dsh-log-skills.patch.yml 插入独立 provider，不替换标准预设。
- 两项真实 web profile 验证发现及读取对应 Skill、未见另一场景，0 模型步骤；临时实例均已关闭。未修改／重启主力 3080 或模型账号配置。根级公共 Skill 仍保留并指引场景脚本，完整隔离未完成。
- Codex 实际发现与两环境只读查询通过，反重力 UI 读取超时尚未验收。详情：dev-playbook/ops/07-架构与知识/场景日志接入验收.md。

- 2026-10-28 场景目录按用户要求改为 prod-troubleshooting、test-troubleshooting、development。DSH 局部挂载绝对路径及测试已同步；两项真实 profile 验证仍通过，0 模型步骤，主力进程与全机配置未改。

<a id="role-skills"></a>

## 2026-10-29（dev-playbook角色原生技能发现适配，主力待启用）
- 默认skill-filesystem按Git根发现，角色子目录AGENTS被读取不等于原生Skill已注册。工作台ops-dispatch1.3.0新增scene-skills.js，复用现有dsh-skill-filesystem并按查询cwd／真实路径过滤四角色；公共／用户／内置provider不变，不改DSH核心、账号或全局profile。依赖与既有dsh-tools一样链接当前checkout。
- 9项真实web profile发现／原生skill加载验收通过，含默认不带角色patch及旧patch兼容；同一Agent通过working_directory切四角色、根、角色子目录、旧软链及仓外共8视图无串场，0模型步骤。9项旧入口与1项真实委派策略回归通过。
- 主力3080 PID31998仍有活动会话／外部连接，未重启或热卸载。实现完成不表示主力已启用；当前运行态仍可按角色AGENTS明确路径读Skill兜底。切换须再次确认无活跃步骤／待处理调用、近3分钟无会话写入且无外部连接。证据、回退及最新状态：dev-playbook/ops/07-架构与知识/DSH场景技能发现修复.md。

<a id="compile-review"></a>

## 2026-10-29（4ff20c64分析场景编译等待复核）
- 最近轮次绕开公共构建入口，裸mvn3.9.9/JDK17因Lombok失败，再临时切JDK8编译；16:34:09任务已结束，后续13项测试通过，不是持续编译死锁。管道tail再echo会掩盖真实Maven退出码。
- 工作台分析角色现已直链DEVELOPMENT构建／测试入口，CALLING动态段明确普通Java优先可用IDEA、Maven复用登记环境及真实结果；已有当前代码的有效验证不得因换入口／补格式再跑。10项兼容及真实profile回归通过，未改DSH核心或重启主力，也未接管业务验证。记录：dev-playbook/ops/07-架构与知识/案例复盘/2026-10-29-DSH分析场景绕开构建入口.md。

- 4ff20c64收尾核实：仍额外重编79秒，16:40:53返回Maven真实退出码0，第7回合seq541 completed；13项既有单测已通过。已补文本规则不等于本次在途动作已被改变，复用已有验证的实际效果继续跟进。

<a id="coupon-review"></a>

## 2026-11-03（会话复盘：商家券补同步 43 分钟，重复调用未硬停 + 模型侧 prefill 慢）
- 审计 session-93f6fd52-6014-460d-a5a9-923efa3bcb6a（prod-troubleshooting，TSCOC261022DSRCUI20）：用户 17:48:15 提问 → 18:37:43 改完文档，墙钟约 50 分钟；53 模型步骤 / 173 工具调用（152 bash）、turn1 被用户 abort。工具净执行仅 ~7.5 分钟（bash 6m9s），**~42 分钟为模型侧往返**；全程 reasoning 仅约 2 万 token，3 个步骤等首个 tool call 分别 134/329/281 秒——大头是 top-zjy 网关大上下文 prefill／排队，非推理长考；正反馈恶化：步骤越多上下文越大、每步 prefill 越慢。
- 重复调用未硬停：13 组原样重复 bash（最坏同参数 10 次）、同查询 0 命中重试 20 次；宿主仅注入 inbox 警告（"consecutive_calls: 5/8"）未拦截。tools.guard 10-28 台账已修 execution.arguments 字段，本次真实会话仍未硬停，需再验证真实执行拦截链路。
- 工具诊断性缺口：code_search.search 把未知参数 count:15 静默拼进查询串 → 0 命中连试 4 次；read_branch_code 输出无总行数／窗口／截断元信息 → 同文件同参数 10 连读；会话开局 prd-* 场景 skill 未注册（场景技能自动发现修复未落到该实例，或启动未挂 dsh-skills.patch.yml）。
- 复盘报告＋四向提案（工具/SOP/短路/记忆，待人工拍板）：dev-playbook/ops/07-架构与知识/案例复盘/2026-11-03-DSH商家券补同步会话43分钟复盘.md。本轮未改任何前台规则、DSH 源码与运行态。

<a id="nov14-ops-dispatch-retire"></a>

## 2026-11-14 · 下线 @local/dsh-ops-dispatch 插件

- 从 `~/.dsh/profiles/web/package.json` 的 `bundles` 与 `dependencies` 中彻底移除；
- 清理 `node_modules/@local/dsh-ops-dispatch` 软链；
- 重载 DSH Web 服务生效，Host 运行环境进一步轻量纯粹化。

<a id="nov14-ops-dispatch-guard"></a>

## 2026-11-14 · 修复 ops-dispatch 工具守卫兼容性故障

- 现象：会话内任何工具调用（bash、read、write、web_fetch、cordis_inspect）均在 Host 层被拒绝拦截。
- 根因：DSH 升级至 0.2.2-rc 后，Agent Teams 子系统正式重构入 `packages/team/agent-team`，废弃了旧版实验性 `ctx.agentTeams.tryMembership(agent)` 方法（改由 `ctx.subagents` 管理）；挂载的本地插件 `@local/dsh-ops-dispatch`（`plugins/dsh-workbench/index.js:378`）在全局 `ctx.tools.guard` 中裸调该方法，导致每次工具前置鉴权抛出 `TypeError: ctx.agentTeams.tryMembership is not a function` 熔断拦截。
- 修复：安全兼容探测 `tryMembership`，无该方法时平滑对齐现代 `ctx.subagents.rootOf` 与普通根会话判定；`compat.test.mjs` 24/24 单测全绿，平滑热重载后所有工具调用全面恢复。

<a id="oct28-scenario-workspace"></a>

## 2026-10-28 · 生产／测试场景工作区调研

  - 本机 skill-filesystem 以最近 .git 为项目根，缺 Git 时使用 cwd；普通仓库子目录不会自动隔离根技能。用户希望同时支持 DSH、Codex、反重力，当前建议同级场景工作目录，公共场景定义与工具仍维护在 dev-playbook。
  - ops-dispatch 的 inWorkbench 目前只匹配 dev-playbook 及子目录；若后续创建同级场景，须明确登记范围或验证公共规则加载，不能假定已继承委派提示／旧专员检查。此次仅调研记录，未改 profile、插件代码、主力进程或模型配置。
  - 方案与待验收项：dev-playbook/ops/07-架构与知识/场景工作区方案.md。
