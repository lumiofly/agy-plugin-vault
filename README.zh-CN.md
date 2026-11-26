<div align="center">

<img src="assets/logo.svg" alt="agy-plugin-vault logo" width="76" />

# agy-plugin-vault

**Google Antigravity 工作区插件白名单管理器（原生 MCP App）**

[English](README.md) · 简体中文 · [安全说明](SECURITY.md) · [更新日志](CHANGELOG.md)

</div>

<br />

`agy-plugin-vault` 是一款面向 **Google Antigravity**（桌面端与 IDE）的**零运行时依赖原生 MCP App 插件**。它将交互式 **Plugin Vault（插件白名单）** 管理面板直接嵌入 Antigravity 左侧边栏与右侧辅助面板 `+` 菜单，让你按工作区隔离、启停、同步和迁移专项插件——**不改动 `app.asar` 客户端文件、软件升级不丢失**，也避免重型技能与 MCP 服务全局堆砌。

---

## 界面预览

| 按工作区视图（深色主题） | 按套件视图（浅色主题） |
| :---: | :---: |
| <img src="assets/preview-dark.png" alt="工作区插件白名单 - 按工作区视图（深色）" width="100%" /> | <img src="assets/preview-light.png" alt="工作区插件白名单 - 按套件视图（浅色）" width="100%" /> |

---

## 核心特性

- **零 ASAR 侵入、更新不掉**：通过 Antigravity 原生插件与 MCP App 协议加载（`global` 侧边栏 + `aux_pane` 辅助面板），客户端版本升级不会覆盖它。
- **工作区严格隔离（零 symlink）**：勾选启用的套件按需物化复制到 `<工作区>/.agents/plugins/<pack>/`（无需 `.git` 目录），不创建任何 symlink 或 Windows junction。
- **新用户开箱即用（冷启动引导）**：支持直接从界面扫描 `~/.gemini/config/plugins/`，一键将重型全局插件**移入**或**复制到** `~/.gemini/plugin-vault/`，也可导入本地插件目录；随时支持「恢复到全局」。
- **主从分栏 + 双视角切换**：
  - **按工作区**：左栏切换项目，右栏管理该项目启用的套件（含 `全部 / 已启用 / 未启用` 筛选与一键「清空」）；
  - **按套件**：反查某个套件在全部工作区中的挂载情况，一次给多个工作区勾选。
  - **窄屏自适应**：右侧窄辅助面板（`<= 640px`）自动折叠为紧凑下拉选择器。
- **互斥拦截与哈希快取**：支持在界面配置套件互斥关系，冲突时弹窗 **「一键切换」**；目录未修改时复用 `mtime + size` 快取，改动或点体检/刷新时做全量 Ordinal SHA-256 校验。
- **零运行时依赖与双语界面**：`dist/server.mjs` 与单文件 `dist/app.html` 已预先打包（CSP `default-src 'none'` 合规），终端用户只需 **Node.js >= 20**；内置右上角 `EN / 中文` 一键切换。

---

## 快速安装

### 方式一：通过 Antigravity CLI 安装

```bash
agy plugin install https://github.com/lumiofly/agy-plugin-vault
```

### 方式二：直接克隆到插件目录（Windows / macOS / Linux 通用）

Antigravity 会自动发现 `~/.gemini/config/plugins/` 下的插件：

**Windows (PowerShell)：**
```powershell
git clone https://github.com/lumiofly/agy-plugin-vault.git "$HOME\.gemini\config\plugins\agy-plugin-vault"
```

**macOS / Linux：**
```bash
git clone https://github.com/lumiofly/agy-plugin-vault.git ~/.gemini/config/plugins/agy-plugin-vault
```

> 仓库已提交预编译产物 `dist/`，安装后无需运行 `npm install`。

### 使用步骤

1. 重启 Antigravity（或刷新 MCP 服务）使 `agy-plugin-vault` 就绪。
2. 在左侧边栏点击 **Plugin Vault**（或从右侧 `+` 辅助面板打开，也可在对话中调用 `open_vault_manager`）。
3. 首次使用仓库为空时，点击 **「迁入全局插件 / 导入本地套件」** 将重型全局插件迁入仓库，或在本地目录导入套件。
4. 为需要该套件的工作区打开开关；在该工作区新建会话即可生效。

---

## 安全与防误删保障

- **分阶段 SHA-256 校验搬迁**：迁入仓库或放回全局时，先复制到临时 staging 目录并核验全文件 SHA-256 完全一致，原子重命名就位后才移除源目录。
- **未托管手工插件保护**：工作区 `.agents/plugins/` 下没有 `.vault-managed.json`（`managedBy` 为 `agy-plugin-vault` 或 `agy-vault`）的目录，在卸载、同步或一键清空时绝不会被覆盖或删除。
- **禁止软链接 / junction**：拒绝处理或穿越符号链接，规避递归删除风险。
- **防自迁移保护**：禁止将 `agy-plugin-vault` 自身迁出全局目录。
- **低上下文占用**：后台读写与迁移工具全部标记 `visibility: ["app"]`，不会进入模型工具列表浪费 token。

---

## 开发与验证

```bash
npm install
npm run build     # 重新构建 dist/app.html 与零依赖 dist/server.mjs
npm test          # 运行安全边界、跨平台核心、零依赖 MCP E2E 与隐私脱敏审计
```

---

## 开源协议

[MIT](LICENSE)
