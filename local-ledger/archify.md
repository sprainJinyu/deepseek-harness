# Archify 出图插件（@tt-a1i/archify-dsh）

[返回本机 dsh 台账](../LOCAL_LEDGER.md)

> 一条事实源：web profile 已装 1.1.0，skill-only；CLI 冒烟通过，尚未对真实仓库出图。

## 当前状态

- 已装：`@tt-a1i/archify-dsh@1.1.0`（2026-11-20 装入 web profile，`install_bundle` 应用成功）。
- 形态：**skill-only bundle**。`cordis.patch.yml` 只 insert 一个 `dsh-skill-filesystem` 实例
  （`providerName: archify-plugin`，`bundledSkillDir` 用 `!!js` + `createRequire(baseUrl)` 定位包内 `skills/`），
  不加工具、不加 Web 客户端、不注册网络/凭据、无 install hook、0 运行时依赖。
- 包内自带 Archify 3.2.0（`bin/archify.mjs` + 9 类图的 schema/examples），产物是自包含 HTML。

## 验证记录（2026-11-20）

| 检查 | 结果 |
|---|---|
| profile 清单 | `dsh plugin --profile web list` 含该包，`package.json` 的 `dsh.profile.bundles` 已追加 |
| 技能挂载 | 装完同一会话的技能目录即时出现 `archify`（`patchReload: live`，未重启） |
| CLI 冒烟 | `node …/skills/archify/bin/archify.mjs render sequence candidate.json` → 824 KB HTML，`generator: archify 3.2.0` |
| 遮蔽检查 | `~/.dsh/skills` 无同名 `archify`；`hermes-agent/optional-skills/...` 不属于 DSH 技能根，不构成遮蔽 |

## 注意

- 上游 acceptance host 是 `dsh@0.2.1-rc.2`，本机 `0.2.2-rc.3` 高一个补丁档；无 `engines.dsh` 限制，未做豁免。
- 安装顺带把 `@deepseek-ai/dsh-home-paths@0.2.2-rc.1` 拉进 profile `node_modules`（与本机 rc.3 差一档，路径工具，暂未见影响；`pnpm` 报了通用 peer 警告，非本插件特有）。
- 个人 / 项目同名技能会盖过本 bundle；升级插件不等于升级生效技能，诊断时看实际加载源路径。

## 待办

- 对真实仓库出图一次，确认 Skill 的仓库取证路径（`references/repository-authoring.md`）在本机可用。
- 卸载：`dsh plugin --profile web remove @tt-a1i/archify-dsh`。