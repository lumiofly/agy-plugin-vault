import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from "@modelcontextprotocol/ext-apps";

const appEl = document.getElementById("app") as HTMLElement;
const app = new App({ name: "agy-plugin-vault", version: "1.0.0" });

const STRINGS = {
  en: {
    appTitle: "Plugin Vault",
    byWorkspace: "By Workspace",
    byPack: "By Pack",
    healthyAll: "All synced · 0 issues",
    errorsN: (n: number) => `${n} error(s)`,
    driftedN: (n: number) => `${n} out of sync`,
    syncAll: "Sync All",
    doctor: "Doctor",
    refresh: "Refresh",
    manageVault: "+ Manage Vault",
    loading: "Connecting to Plugin Vault & scanning workspaces...",
    loadFailed: "Failed to load state.",
    reload: "Reload",
    infoBanner: (wsCount: number, packCount: number, skillCount: number, globalCount: number) =>
      `Vault: <strong>${packCount}</strong> pack(s) / ${skillCount} skill(s) · <strong>${wsCount}</strong> workspace(s) · ${globalCount} global plugin(s) ready to migrate`,
    tipChanged: "Changes materialized under .agents/plugins/. Start a new session in that workspace to apply.",
    tipDefault: "Materialized copies per workspace (zero symlinks). Workspaces stay strictly isolated.",
    searchWs: "Filter workspaces...",
    searchPack: "Filter packs...",
    addBtn: "+ Add",
    collapse: "Close",
    addPlaceholder: "Paste local workspace directory path, e.g. /Users/alice/projects/app",
    confirmAdd: "Add",
    cancel: "Cancel",
    addEmptyErr: "Please enter a valid workspace folder path",
    customTag: "Custom",
    agyTag: "Antigravity",
    missingDir: "Missing directory",
    copyPath: "Copy path",
    copied: "Path copied",
    copyFailed: "Clipboard unavailable here",
    enabledSummary: (p: number, s: number, c: number) => `${p} pack(s) · ${s} skill(s) · ${c} chars`,
    clearWs: "Clear",
    removeWs: "Remove",
    filterAll: (n: number) => `All (${n})`,
    filterEnabled: (n: number) => `Enabled (${n})`,
    filterDisabled: (n: number) => `Disabled (${n})`,
    noMatchPack: "No packs match your filter.",
    noMatchWs: "No workspaces match your filter.",
    outOfSync: "Out of sync",
    syncNow: "Sync",
    enabledPill: "Enabled",
    conflictsWith: (list: string) => `Conflicts with ${list}`,
    processing: "Working...",
    details: "Details",
    skillCount: (n: number) => `${n} skill(s)`,
    unmanagedNote: (list: string) => `Unmanaged manual plugins (never deleted by clear/unmount): `,
    wsEnabledCount: (on: number, total: number) => `${on} / ${total} workspaces`,
    skillsDetailsCount: (n: number) => `Skills & Rules (${n})`,
    emptyVaultTitle: "Your Plugin Vault is empty",
    emptyVaultBody:
      "Move heavy domain plugins out of ~/.gemini/config/plugins/ into the on-demand Vault, or import a local plugin folder to start whitelisting per workspace.",
    emptyVaultBtn: "Migrate or Import Plugins",
    conflictTitle: "Mutually Exclusive Packs Detected",
    conflictDesc: (a: string, b: string) =>
      `<strong>${a}</strong> is marked as mutually exclusive with <strong>${b}</strong> in this workspace.`,
    conflictHint: "One-Click Switch cleanly unmounts the conflicting pack before enabling the new one.",
    forceEnable: "Force Both",
    oneClickSwitch: "One-Click Switch",
    clearTitle: "Clear Workspace Managed Packs",
    clearBody: (name: string, n: number) =>
      `Unmount all ${n} Vault-managed pack(s) from <strong>${name}</strong>? Only managed copies in .agents/plugins/ are removed; your code and manual plugins stay intact.`,
    confirmClear: "Clear All",
    doctorTitle: "Vault & Whitelist Doctor Report",
    doctorOk: (p: number, w: number) => `All checks passed (${p} pack(s) / ${w} workspace(s), 0 issues)`,
    doctorFail: (n: number) => `${n} issue(s) found`,
    colPack: "Pack",
    colSkills: "Skills",
    colChars: "Desc Chars",
    colHash: "Hash",
    issuesLabel: "Details:",
    close: "Close",
    vaultModalTitle: "Manage Plugin Vault (Cold-Start & Migration)",
    tabMigrateGlobal: "Migrate Global Plugins",
    tabImportLocal: "Import Local Folder",
    migrateHint:
      "Select plugins from ~/.gemini/config/plugins/ to move or copy into ~/.gemini/plugin-vault/. Verified via staged SHA-256 copy before removing global source.",
    modeMove: "Move to Vault (Recommended — stops global loading, reversible)",
    modeCopy: "Copy to Vault (Keep global copy active)",
    noGlobalFound: "No migratable user global plugins found in ~/.gemini/config/plugins/.",
    alreadyInVaultBadge: "In Vault",
    symlinkBadge: "Symlink (Blocked)",
    migrateAction: "Migrate",
    importHint: "Import any local plugin directory containing a valid plugin.json into ~/.gemini/plugin-vault/.",
    importPathPlaceholder: "Source plugin folder path",
    importIdPlaceholder: "Optional custom pack ID (defaults to plugin.json name)",
    importBtn: "Import Pack",
    conflictEditorTitle: "Mutual-Exclusion Rules (Optional)",
    saveConflicts: "Save Rules",
    restoreGlobalBtn: "Restore to Global",
    restoreRemoveChk: "Also remove from Vault after restoring (requires 0 workspaces mounted)",
    confirmRestoreBtn: "Confirm Restore",
    noDesc: "No description",
    presetsLabel: "Presets:",
    conflictsLabel: "Conflicts:",
  },
  "zh-CN": {
    appTitle: "工作区插件白名单",
    byWorkspace: "按工作区",
    byPack: "按套件",
    healthyAll: "全部同步 · 0 问题",
    errorsN: (n: number) => `${n} 项错误`,
    driftedN: (n: number) => `${n} 项待同步`,
    syncAll: "全部同步",
    doctor: "体检",
    refresh: "刷新",
    manageVault: "+ 纳管套件",
    loading: "正在连接插件仓库与工作区状态...",
    loadFailed: "未能加载状态。",
    reload: "重新加载",
    infoBanner: (wsCount: number, packCount: number, skillCount: number, globalCount: number) =>
      `仓库共 <strong>${packCount}</strong> 套件 / ${skillCount} 技能 · <strong>${wsCount}</strong> 个工作区 · ${globalCount} 个全局插件可迁入按需库`,
    tipChanged: "白名单已物化至 .agents/plugins/，在对应工作区新建会话即刻生效。",
    tipDefault: "每个工作区独立物化复制（零 symlink），互不干扰、升级不掉。",
    searchWs: "搜工作区...",
    searchPack: "搜套件...",
    addBtn: "+ 添加",
    collapse: "收起",
    addPlaceholder: "粘贴本地工作区目录绝对路径，例如 E:\\Projects\\Demo",
    confirmAdd: "确认添加",
    cancel: "取消",
    addEmptyErr: "请输入或粘贴有效的工作区目录路径",
    customTag: "自定",
    agyTag: "Antigravity",
    missingDir: "目录不存在",
    copyPath: "复制路径",
    copied: "已复制路径",
    copyFailed: "当前环境不支持剪贴板写入",
    enabledSummary: (p: number, s: number, c: number) => `已启 ${p} 套件 · ${s} 技能 · ${c} 字符`,
    clearWs: "清空",
    removeWs: "移除",
    filterAll: (n: number) => `全部 (${n})`,
    filterEnabled: (n: number) => `已启用 (${n})`,
    filterDisabled: (n: number) => `未启用 (${n})`,
    noMatchPack: "当前筛选条件下没有匹配的套件。",
    noMatchWs: "当前筛选条件下没有匹配的工作区。",
    outOfSync: "待同步",
    syncNow: "立即同步",
    enabledPill: "已启用",
    conflictsWith: (list: string) => `与 ${list} 互斥`,
    processing: "处理中...",
    details: "详情",
    skillCount: (n: number) => `${n} 技能`,
    unmanagedNote: () => "非托管手工插件（不受清空/卸载影响）：",
    wsEnabledCount: (on: number, total: number) => `${on} / ${total} 工作区启用`,
    skillsDetailsCount: (n: number) => `技能与规则 (${n})`,
    emptyVaultTitle: "中央插件仓库还是空的",
    emptyVaultBody:
      "可从全局插件目录一键迁入重型套件到按需仓库（支持随时恢复回全局），或从本地文件夹导入套件，之后即可按工作区勾选白名单。",
    emptyVaultBtn: "迁入全局插件 / 导入本地套件",
    conflictTitle: "检测到互斥套件",
    conflictDesc: (a: string, b: string) =>
      `套件 <strong>${a}</strong> 与当前工作区已启用的 <strong>${b}</strong> 互斥。`,
    conflictHint: "推荐一键切换（自动卸载旧套件并启用新套件），避免技能触发互相打架。",
    forceEnable: "强制同时启用",
    oneClickSwitch: "一键切换",
    clearTitle: "清空工作区托管套件",
    clearBody: (name: string, n: number) =>
      `确定卸载工作区 <strong>${name}</strong> 的全部 ${n} 个仓库托管套件吗？仅删除 .agents/plugins/ 下受托管的副本，业务代码与手工插件不受影响。`,
    confirmClear: "确认清空",
    doctorTitle: "仓库与白名单体检报告",
    doctorOk: (p: number, w: number) => `全部检查通过（${p} 套件 / ${w} 工作区，0 问题）`,
    doctorFail: (n: number) => `发现 ${n} 个问题`,
    colPack: "套件",
    colSkills: "技能数",
    colChars: "描述字符",
    colHash: "哈希前缀",
    issuesLabel: "问题明细：",
    close: "关闭",
    vaultModalTitle: "纳管仓库套件（冷启动迁入与本地导入）",
    tabMigrateGlobal: "从全局插件迁入",
    tabImportLocal: "从本地目录导入",
    migrateHint:
      "选择 ~/.gemini/config/plugins/ 中的插件迁入按需仓库。迁移采用「临时复制 + SHA-256 校验 + 原子重命名」后才清理全局源目录，支持随时放回全局。",
    modeMove: "移入仓库（推荐：不再全局常驻，可逆放回）",
    modeCopy: "复制到仓库（保留全局原副本）",
    noGlobalFound: "未在 ~/.gemini/config/plugins/ 发现可迁入的用户全局插件。",
    alreadyInVaultBadge: "已在仓库",
    symlinkBadge: "软链接（拒绝迁移）",
    migrateAction: "迁入仓库",
    importHint: "选择包含 plugin.json 的本地插件文件夹导入 ~/.gemini/plugin-vault/。",
    importPathPlaceholder: "粘贴本地插件目录路径",
    importIdPlaceholder: "可选自定义 Pack ID（留空则读取 plugin.json name）",
    importBtn: "导入仓库",
    conflictEditorTitle: "互斥规则设置（可选）",
    saveConflicts: "保存规则",
    restoreGlobalBtn: "恢复到全局插件",
    restoreRemoveChk: "恢复后同时从仓库移除（需所有工作区已卸载）",
    confirmRestoreBtn: "确认放回全局",
    noDesc: "无描述",
    presetsLabel: "预设：",
    conflictsLabel: "互斥：",
  },
};

function detectLang(locale?: string): "en" | "zh-CN" {
  const src = (locale || navigator.language || "en").toLowerCase();
  return src.startsWith("zh") ? "zh-CN" : "en";
}

const state = {
  lang: detectLang() as "en" | "zh-CN",
  data: null as any,
  loading: true,
  busyKey: null as string | null,
  viewMode: "workspace" as "workspace" | "pack",
  selectedWorkspace: null as string | null,
  selectedPack: null as string | null,
  masterQuery: "",
  detailQuery: "",
  detailFilter: "all" as "all" | "enabled" | "disabled",
  showAddForm: false,
  addInputValue: "",
  addError: "",
  detailPackId: null as string | null,
  editConflictsDraft: new Set<string>(),
  restoreRemoveChecked: false,
  showVaultModal: false,
  vaultModalTab: "migrate" as "migrate" | "import",
  migrateMode: "move" as "move" | "copy",
  importSourcePath: "",
  importPackId: "",
  importError: "",
  confirmClearWs: null as any,
  pendingConflict: null as any,
  showDoctorModal: false,
  changedSinceOpen: false,
  toasts: [] as Array<{ id: number; text: string; kind: string }>,
};

function t() {
  return STRINGS[state.lang];
}

let mutationChain = Promise.resolve();
function runSerialized<T>(fn: () => Promise<T>): Promise<T> {
  const next = mutationChain.then(fn, fn);
  mutationChain = next.catch(() => {});
  return next;
}

function esc(s: unknown): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function showToast(text: string, kind = "ok") {
  const id = Date.now() + Math.random();
  state.toasts.push({ id, text, kind });
  renderToasts();
  setTimeout(() => {
    state.toasts = state.toasts.filter((x) => x.id !== id);
    renderToasts();
  }, 3400);
}

function applyThemeContext(ctx: any) {
  if (!ctx) return;
  if (ctx.theme) applyDocumentTheme(ctx.theme);
  if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
  if (ctx.locale) {
    state.lang = detectLang(ctx.locale);
  }
}

async function callAppTool(name: string, args: Record<string, unknown> = {}) {
  const res: any = await app.callServerTool({ name, arguments: args });
  if (res?.isError) {
    const msg = res.content?.map((c: any) => c.text).filter(Boolean).join(" ") || "Tool error";
    throw new Error(msg);
  }
  if (res?.structuredContent) return res.structuredContent;
  const txt = res?.content?.[0]?.text;
  if (txt) {
    try {
      return JSON.parse(txt);
    } catch {
      return { message: txt };
    }
  }
  return {};
}

function syncSelections(d: any) {
  if (!d.workspaces.some((w: any) => w.path === state.selectedWorkspace)) {
    state.selectedWorkspace = d.workspaces[0]?.path ?? null;
  }
  if (!d.packs.some((p: any) => p.id === state.selectedPack)) {
    state.selectedPack = d.packs[0]?.id ?? null;
  }
}

function updateStateData(payload: any) {
  if (payload && payload.workspaces && payload.packs) {
    state.data = payload;
    syncSelections(payload);
  } else if (payload && payload.state) {
    state.data = payload.state;
    syncSelections(payload.state);
  }
  state.loading = false;
  render();
}

async function refreshState(silent = false, forceRehash = false) {
  try {
    const res = await runSerialized(() => callAppTool("vault_get_state", { forceRehash }));
    updateStateData(res);
    if (!silent) showToast(state.lang === "zh-CN" ? "已刷新状态" : "Refreshed");
  } catch (e: any) {
    state.loading = false;
    render();
    showToast(e.message, "err");
  }
}

async function handleToggle(wsPath: string, packId: string, targetEnabled: boolean) {
  if (state.busyKey) return;
  state.busyKey = `${wsPath}::${packId}`;
  render();
  try {
    const res = await runSerialized(() =>
      callAppTool("vault_toggle_pack", { workspace: wsPath, pack: packId, enabled: targetEnabled, force: false })
    );
    updateStateData(res);
    if (res.ok === false && res.code === "CONFLICT") {
      state.pendingConflict = res.conflict;
      render();
      return;
    }
    if (res.ok === false) {
      showToast(res.error || "Rejected", "err");
      return;
    }
    state.changedSinceOpen = true;
    showToast(res.message || "Updated");
  } catch (e: any) {
    showToast(e.message, "err");
  } finally {
    state.busyKey = null;
    render();
  }
}

async function handleSwitchConflict(forceInstead = false) {
  const c = state.pendingConflict;
  if (!c || state.busyKey) return;
  state.busyKey = `${c.workspace}::${c.pack}`;
  render();
  try {
    const res = await runSerialized(() =>
      forceInstead
        ? callAppTool("vault_toggle_pack", { workspace: c.workspace, pack: c.pack, enabled: true, force: true })
        : callAppTool("vault_switch_conflict", {
            workspace: c.workspace,
            mountPack: c.pack,
            unmountPacks: c.conflictingPacks.map((x: any) => x.id),
          })
    );
    state.pendingConflict = null;
    updateStateData(res);
    if (res.ok === false) showToast(res.error, "err");
    else {
      state.changedSinceOpen = true;
      showToast(res.message);
    }
  } catch (e: any) {
    showToast(e.message, "err");
  } finally {
    state.busyKey = null;
    render();
  }
}

async function handleClearWorkspace() {
  const ws = state.confirmClearWs;
  if (!ws || state.busyKey) return;
  state.busyKey = `clear::${ws.path}`;
  render();
  try {
    const res = await runSerialized(() => callAppTool("vault_unmount_all", { workspace: ws.path }));
    state.confirmClearWs = null;
    updateStateData(res);
    if (res.ok === false) showToast(res.error, "err");
    else {
      state.changedSinceOpen = true;
      showToast(res.message);
    }
  } catch (e: any) {
    showToast(e.message, "err");
  } finally {
    state.busyKey = null;
    render();
  }
}

async function handleSync(workspace = "") {
  if (state.busyKey) return;
  state.busyKey = workspace ? `sync::${workspace}` : "sync::all";
  render();
  try {
    const res = await runSerialized(() => callAppTool("vault_sync", { workspace }));
    updateStateData(res);
    showToast(res.message);
  } catch (e: any) {
    showToast(e.message, "err");
  } finally {
    state.busyKey = null;
    render();
  }
}

async function handleDoctor() {
  if (state.busyKey) return;
  state.busyKey = "doctor";
  render();
  try {
    const res = await runSerialized(() => callAppTool("vault_doctor", {}));
    updateStateData(res);
    state.showDoctorModal = true;
  } catch (e: any) {
    showToast(e.message, "err");
  } finally {
    state.busyKey = null;
    render();
  }
}

async function handleAddWorkspace(inputPath: string) {
  const clean = String(inputPath || "").trim();
  if (!clean) {
    state.addError = t().addEmptyErr;
    render();
    return;
  }
  if (state.busyKey) return;
  state.busyKey = "add-ws";
  state.addError = "";
  render();
  try {
    const res = await runSerialized(() => callAppTool("vault_add_workspace", { path: clean }));
    updateStateData(res);
    if (res.ok === false) {
      state.addError = res.error;
    } else {
      state.showAddForm = false;
      state.addInputValue = "";
      state.addError = "";
      if (res.workspacePath) state.selectedWorkspace = res.workspacePath;
      state.viewMode = "workspace";
      showToast(res.message);
    }
  } catch (e: any) {
    state.addError = e.message;
  } finally {
    state.busyKey = null;
    render();
  }
}

async function handleRemoveWorkspace(wsPath: string) {
  if (state.busyKey) return;
  state.busyKey = `rm::${wsPath}`;
  render();
  try {
    const res = await runSerialized(() => callAppTool("vault_remove_workspace", { path: wsPath }));
    updateStateData(res);
    showToast(res.ok === false ? res.error : res.message, res.ok === false ? "err" : "ok");
  } catch (e: any) {
    showToast(e.message, "err");
  } finally {
    state.busyKey = null;
    render();
  }
}

async function handleMigrateGlobal(pluginId: string) {
  if (state.busyKey) return;
  state.busyKey = `mig::${pluginId}`;
  render();
  try {
    const res = await runSerialized(() =>
      callAppTool("vault_migrate_global", { pluginId, mode: state.migrateMode })
    );
    updateStateData(res);
    if (res.ok === false) {
      showToast(res.error, "err");
    } else {
      state.selectedPack = pluginId;
      state.changedSinceOpen = true;
      showToast(res.message);
    }
  } catch (e: any) {
    showToast(e.message, "err");
  } finally {
    state.busyKey = null;
    render();
  }
}

async function handleImportLocal() {
  const src = state.importSourcePath.trim();
  if (!src) {
    state.importError = t().addEmptyErr;
    render();
    return;
  }
  if (state.busyKey) return;
  state.busyKey = "import-local";
  state.importError = "";
  render();
  try {
    const res = await runSerialized(() =>
      callAppTool("vault_import_local", {
        sourcePath: src,
        packId: state.importPackId.trim() || undefined,
      })
    );
    updateStateData(res);
    if (res.ok === false) {
      state.importError = res.error;
    } else {
      state.importSourcePath = "";
      state.importPackId = "";
      state.importError = "";
      state.showVaultModal = false;
      if (res.packId) state.selectedPack = res.packId;
      showToast(res.message);
    }
  } catch (e: any) {
    state.importError = e.message;
  } finally {
    state.busyKey = null;
    render();
  }
}

async function handleSaveConflicts(packId: string) {
  if (state.busyKey) return;
  state.busyKey = `meta::${packId}`;
  render();
  try {
    const res = await runSerialized(() =>
      callAppTool("vault_update_pack_meta", {
        packId,
        conflictsWith: Array.from(state.editConflictsDraft),
      })
    );
    updateStateData(res);
    showToast(res.ok === false ? res.error : res.message, res.ok === false ? "err" : "ok");
  } catch (e: any) {
    showToast(e.message, "err");
  } finally {
    state.busyKey = null;
    render();
  }
}

async function handleRestoreGlobal(packId: string) {
  if (state.busyKey) return;
  state.busyKey = `restore::${packId}`;
  render();
  try {
    const res = await runSerialized(() =>
      callAppTool("vault_restore_global", {
        packId,
        removeFromVault: state.restoreRemoveChecked,
      })
    );
    updateStateData(res);
    if (res.ok === false) {
      showToast(res.error, "err");
    } else {
      if (state.restoreRemoveChecked) state.detailPackId = null;
      state.changedSinceOpen = true;
      showToast(res.message);
    }
  } catch (e: any) {
    showToast(e.message, "err");
  } finally {
    state.busyKey = null;
    render();
  }
}

function renderToasts() {
  let tc = document.querySelector(".toast-container");
  if (!tc) {
    tc = document.createElement("div");
    tc.className = "toast-container";
    document.body.appendChild(tc);
  }
  tc.innerHTML = state.toasts
    .map((x) => `<div class="toast ${x.kind === "err" ? "toast-err" : "toast-ok"}">${esc(x.text)}</div>`)
    .join("");
}

function renderWorkspaceDetail(d: any, ws: any): string {
  const L = t();
  if (!ws) {
    return `<div class="empty-state">${esc(L.noMatchWs)}</div>`;
  }

  if (d.packs.length === 0) {
    return `
      <div class="detail-header">
        <div>
          <div class="detail-title-row">
            <span class="detail-name">${esc(ws.name)}</span>
            <span class="badge">${ws.source === "antigravity" ? L.agyTag : L.customTag}</span>
          </div>
          <div class="detail-sub-row">
            <span class="ws-path">${esc(ws.path)}</span>
            <button type="button" class="btn btn-icon" data-action="copy-path" data-path="${esc(ws.path)}">${L.copyPath}</button>
          </div>
        </div>
      </div>
      <div class="onboarding-card">
        <h3>${L.emptyVaultTitle}</h3>
        <p>${L.emptyVaultBody}</p>
        <button type="button" class="btn btn-primary" data-action="open-vault-modal">${L.emptyVaultBtn}</button>
      </div>
    `;
  }

  const mountedMap = new Map<string, any>(ws.mounted.map((m: any) => [m.pack, m]));
  const mountedNames = ws.mounted.map((m: any) => m.pack);

  const q = state.detailQuery.trim().toLowerCase();
  const filtered = d.packs.filter((pk: any) => {
    const isOn = mountedMap.has(pk.id);
    if (state.detailFilter === "enabled" && !isOn) return false;
    if (state.detailFilter === "disabled" && isOn) return false;
    if (q) {
      const hay = `${pk.displayName} ${pk.id} ${pk.description} ${(pk.presets || []).join(" ")}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const canRemove = ws.source === "custom" && ws.mounted.length === 0;
  const rowsHtml =
    filtered.length === 0
      ? `<div class="empty-state">${L.noMatchPack}</div>`
      : filtered
          .map((pk: any) => {
            const mountInfo = mountedMap.get(pk.id);
            const isOn = Boolean(mountInfo);
            const isBusy = state.busyKey === `${ws.path}::${pk.id}`;
            const activeConflict = !isOn
              ? (pk.conflictsWith || []).filter((c: string) => mountedNames.includes(c))
              : [];

            let statusBadge = "";
            if (!ws.exists) {
              statusBadge = `<span class="badge badge-danger">${L.missingDir}</span>`;
            } else if (isOn && mountInfo?.drifted) {
              statusBadge = `<span class="badge badge-warn">${L.outOfSync}</span>
                <button class="btn btn-xs btn-warn" data-action="sync-one" data-ws="${esc(ws.path)}" ${state.busyKey ? "disabled" : ""}>${L.syncNow}</button>`;
            } else if (isOn) {
              statusBadge = `<span class="badge badge-ok">${L.enabledPill}</span>`;
            } else if (activeConflict.length > 0) {
              statusBadge = `<span class="badge">${esc(L.conflictsWith(activeConflict.join(", ")))}</span>`;
            }

            const mcpChips = (pk.mcpServers || [])
              .map((m: string) => `<span class="badge badge-info">MCP: ${esc(m)}</span>`)
              .join("");

            return `
              <div class="item-row">
                <div class="item-left">
                  <button
                    type="button"
                    class="switch"
                    role="switch"
                    aria-checked="${isOn ? "true" : "false"}"
                    aria-label="${esc(pk.displayName)}"
                    data-action="toggle-pack"
                    data-ws="${esc(ws.path)}"
                    data-pack="${esc(pk.id)}"
                    data-enabled="${isOn ? "true" : "false"}"
                    ${!ws.exists || state.busyKey ? "disabled" : ""}
                  >
                    <span class="switch-thumb"></span>
                  </button>
                  <div class="item-info">
                    <div class="item-title-line">
                      <span class="item-title">${esc(pk.displayName)}</span>
                      <span class="item-id">${esc(pk.id)}</span>
                      <span class="badge">${L.skillCount(pk.skillCount)}</span>
                      ${mcpChips}
                      ${isBusy ? `<span class="badge badge-info">${L.processing}</span>` : ""}
                    </div>
                    <div class="item-desc" title="${esc(pk.description)}">${esc(pk.description || L.noDesc)}</div>
                  </div>
                </div>
                <div class="item-actions">
                  ${statusBadge}
                  <button type="button" class="btn btn-xs" data-action="open-pack-detail" data-pack="${esc(pk.id)}">${L.details}</button>
                </div>
              </div>
            `;
          })
          .join("");

  const enabledCount = ws.mounted.length;
  const disabledCount = d.packs.length - enabledCount;

  return `
    <div class="detail-header">
      <div>
        <div class="detail-title-row">
          <span class="detail-name">${esc(ws.name)}</span>
          <span class="badge">${ws.source === "antigravity" ? L.agyTag : L.customTag}</span>
          ${!ws.exists ? `<span class="badge badge-danger">${L.missingDir}</span>` : ""}
        </div>
        <div class="detail-sub-row">
          <span class="ws-path">${esc(ws.path)}</span>
          <button type="button" class="btn btn-icon" data-action="copy-path" data-path="${esc(ws.path)}">${L.copyPath}</button>
        </div>
      </div>
      <div class="detail-actions">
        <span class="badge ${enabledCount > 0 ? "badge-info" : ""}">
          ${L.enabledSummary(enabledCount, ws.totalSkills, ws.totalDescChars)}
        </span>
        ${enabledCount > 0 ? `<button type="button" class="btn btn-xs" data-action="ask-clear-ws" ${state.busyKey ? "disabled" : ""}>${L.clearWs}</button>` : ""}
        ${canRemove ? `<button type="button" class="btn btn-xs btn-danger" data-action="remove-ws" data-ws="${esc(ws.path)}" ${state.busyKey ? "disabled" : ""}>${L.removeWs}</button>` : ""}
      </div>
    </div>
    <div class="detail-toolbar">
      <div class="seg-group">
        <button type="button" class="seg-btn" aria-pressed="${state.detailFilter === "all"}" data-action="set-filter" data-filter="all">${L.filterAll(d.packs.length)}</button>
        <button type="button" class="seg-btn" aria-pressed="${state.detailFilter === "enabled"}" data-action="set-filter" data-filter="enabled">${L.filterEnabled(enabledCount)}</button>
        <button type="button" class="seg-btn" aria-pressed="${state.detailFilter === "disabled"}" data-action="set-filter" data-filter="disabled">${L.filterDisabled(disabledCount)}</button>
      </div>
      <input type="search" class="search-input" id="detail-search" placeholder="${L.searchPack}" value="${esc(state.detailQuery)}" />
    </div>
    <div class="detail-scroll">${rowsHtml}</div>
    ${ws.unmanagedPlugins.length > 0 ? `<div class="ws-footer-note">${L.unmanagedNote(ws.unmanagedPlugins.join(", "))}<code>${esc(ws.unmanagedPlugins.join(", "))}</code></div>` : ""}
  `;
}

function renderPackDetailView(d: any, pk: any): string {
  const L = t();
  if (!pk) {
    return `
      <div class="onboarding-card">
        <h3>${L.emptyVaultTitle}</h3>
        <p>${L.emptyVaultBody}</p>
        <button type="button" class="btn btn-primary" data-action="open-vault-modal">${L.emptyVaultBtn}</button>
      </div>
    `;
  }

  const q = state.detailQuery.trim().toLowerCase();
  let enabledTotal = 0;
  for (const ws of d.workspaces) {
    if (ws.mounted.some((m: any) => m.pack === pk.id)) enabledTotal++;
  }
  const disabledTotal = d.workspaces.length - enabledTotal;

  const filteredWs = d.workspaces.filter((ws: any) => {
    const isOn = ws.mounted.some((m: any) => m.pack === pk.id);
    if (state.detailFilter === "enabled" && !isOn) return false;
    if (state.detailFilter === "disabled" && isOn) return false;
    if (q) {
      const hay = `${ws.name} ${ws.path}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const rowsHtml =
    filteredWs.length === 0
      ? `<div class="empty-state">${L.noMatchWs}</div>`
      : filteredWs
          .map((ws: any) => {
            const mountInfo = ws.mounted.find((m: any) => m.pack === pk.id);
            const isOn = Boolean(mountInfo);
            const isBusy = state.busyKey === `${ws.path}::${pk.id}`;
            const mountedNames = ws.mounted.map((m: any) => m.pack);
            const activeConflict = !isOn
              ? (pk.conflictsWith || []).filter((c: string) => mountedNames.includes(c))
              : [];

            let statusBadge = "";
            if (!ws.exists) {
              statusBadge = `<span class="badge badge-danger">${L.missingDir}</span>`;
            } else if (isOn && mountInfo?.drifted) {
              statusBadge = `<span class="badge badge-warn">${L.outOfSync}</span>
                <button class="btn btn-xs btn-warn" data-action="sync-one" data-ws="${esc(ws.path)}" ${state.busyKey ? "disabled" : ""}>${L.syncNow}</button>`;
            } else if (isOn) {
              statusBadge = `<span class="badge badge-ok">${L.enabledPill}</span>`;
            } else if (activeConflict.length > 0) {
              statusBadge = `<span class="badge">${esc(L.conflictsWith(activeConflict.join(", ")))}</span>`;
            }

            return `
              <div class="item-row">
                <div class="item-left">
                  <button
                    type="button"
                    class="switch"
                    role="switch"
                    aria-checked="${isOn ? "true" : "false"}"
                    aria-label="${esc(ws.name)}"
                    data-action="toggle-pack"
                    data-ws="${esc(ws.path)}"
                    data-pack="${esc(pk.id)}"
                    data-enabled="${isOn ? "true" : "false"}"
                    ${!ws.exists || state.busyKey ? "disabled" : ""}
                  >
                    <span class="switch-thumb"></span>
                  </button>
                  <div class="item-info">
                    <div class="item-title-line">
                      <span class="item-title">${esc(ws.name)}</span>
                      <span class="badge">${ws.source === "antigravity" ? L.agyTag : L.customTag}</span>
                      ${isBusy ? `<span class="badge badge-info">${L.processing}</span>` : ""}
                    </div>
                    <div class="ws-path">${esc(ws.path)}</div>
                  </div>
                </div>
                <div class="item-actions">${statusBadge}</div>
              </div>
            `;
          })
          .join("");

  const mcpChips = (pk.mcpServers || []).map((m: string) => `<span class="badge badge-info">MCP: ${esc(m)}</span>`).join("");

  return `
    <div class="detail-header">
      <div>
        <div class="detail-title-row">
          <span class="detail-name">${esc(pk.displayName)}</span>
          <span class="item-id">${esc(pk.id)}</span>
          ${mcpChips}
        </div>
        <div class="detail-sub-row">
          <span style="color:var(--fg-2);font-size:12px;">${esc(pk.description || L.noDesc)}</span>
        </div>
      </div>
      <div class="detail-actions">
        <span class="badge badge-info">${L.wsEnabledCount(enabledTotal, d.workspaces.length)}</span>
        <button type="button" class="btn btn-xs" data-action="open-pack-detail" data-pack="${esc(pk.id)}">
          ${L.skillsDetailsCount(pk.skillCount)}
        </button>
      </div>
    </div>
    <div class="detail-toolbar">
      <div class="seg-group">
        <button type="button" class="seg-btn" aria-pressed="${state.detailFilter === "all"}" data-action="set-filter" data-filter="all">${L.filterAll(d.workspaces.length)}</button>
        <button type="button" class="seg-btn" aria-pressed="${state.detailFilter === "enabled"}" data-action="set-filter" data-filter="enabled">${L.filterEnabled(enabledTotal)}</button>
        <button type="button" class="seg-btn" aria-pressed="${state.detailFilter === "disabled"}" data-action="set-filter" data-filter="disabled">${L.filterDisabled(disabledTotal)}</button>
      </div>
      <input type="search" class="search-input" id="detail-search" placeholder="${L.searchWs}" value="${esc(state.detailQuery)}" />
    </div>
    <div class="detail-scroll">${rowsHtml}</div>
  `;
}

function render() {
  const L = t();
  if (!state.data && state.loading) {
    appEl.innerHTML = `<div class="app-shell"><div class="empty-state">${L.loading}</div></div>`;
    return;
  }
  const d = state.data;
  if (!d) {
    appEl.innerHTML = `<div class="app-shell"><div class="empty-state">${L.loadFailed}<br><br><button class="btn btn-primary" data-action="refresh">${L.reload}</button></div></div>`;
    return;
  }

  const prevMasterScroll = document.querySelector(".master-list")?.scrollTop ?? 0;
  const prevDetailScroll = document.querySelector(".detail-scroll")?.scrollTop ?? 0;
  const activeEl = document.activeElement as HTMLInputElement | null;
  const activeId = activeEl?.id || null;
  const selStart = activeEl && typeof activeEl.selectionStart === "number" ? activeEl.selectionStart : null;

  const { summary, packs, workspaces, globalPlugins, doctor } = d;
  const isWsMode = state.viewMode === "workspace";
  const mq = state.masterQuery.trim().toLowerCase();

  let healthBadge = `<span class="badge badge-ok">${L.healthyAll}</span>`;
  if (doctor.errorCount > 0) healthBadge = `<span class="badge badge-danger">${L.errorsN(doctor.errorCount)}</span>`;
  else if (summary.driftedCount > 0 || doctor.warnCount > 0) healthBadge = `<span class="badge badge-warn">${L.driftedN(summary.driftedCount)}</span>`;

  const headerHtml = `
    <header class="header">
      <div class="title-group">
        <h1 class="title">${L.appTitle}</h1>
        <div class="seg-group" role="tablist">
          <button type="button" class="seg-btn" aria-pressed="${isWsMode}" data-action="set-view" data-view="workspace">${L.byWorkspace} (${workspaces.length})</button>
          <button type="button" class="seg-btn" aria-pressed="${!isWsMode}" data-action="set-view" data-view="pack">${L.byPack} (${packs.length})</button>
        </div>
        ${healthBadge}
      </div>
      <div class="header-actions">
        <button class="btn btn-primary" data-action="open-vault-modal" ${state.busyKey ? "disabled" : ""}>${L.manageVault}</button>
        <button class="btn ${summary.driftedCount > 0 ? "btn-warn" : ""}" data-action="sync-all" ${state.busyKey ? "disabled" : ""}>
          ${L.syncAll}${summary.driftedCount > 0 ? ` (${summary.driftedCount})` : ""}
        </button>
        <button class="btn" data-action="open-doctor" ${state.busyKey ? "disabled" : ""}>${L.doctor}</button>
        <button class="btn" data-action="refresh" ${state.busyKey ? "disabled" : ""}>${L.refresh}</button>
        <button class="btn btn-xs" data-action="toggle-lang" title="Switch EN / 中文">${state.lang === "zh-CN" ? "EN" : "中文"}</button>
      </div>
    </header>
  `;

  const infoStripHtml = `
    <div class="info-strip">
      <div>${L.infoBanner(summary.totalWorkspaces, summary.totalPacks, summary.totalVaultSkills, summary.totalGlobalPlugins)}</div>
      <div class="session-tip">${state.changedSinceOpen ? L.tipChanged : L.tipDefault}</div>
    </div>
  `;

  const addFormHtml = `
    <form class="add-form" id="add-ws-form" ${state.showAddForm ? "" : "hidden"}>
      <input type="text" class="search-input" id="add-ws-input" value="${esc(state.addInputValue)}" placeholder="${esc(L.addPlaceholder)}" />
      <button type="submit" class="btn btn-primary" ${state.busyKey ? "disabled" : ""}>${L.confirmAdd}</button>
      <button type="button" class="btn" data-action="toggle-add-form">${L.cancel}</button>
      ${state.addError ? `<div class="add-form-error">${esc(state.addError)}</div>` : ""}
    </form>
  `;

  let masterItemsHtml = "";
  let mobileOptionsHtml = "";
  if (isWsMode) {
    const filtered = mq ? workspaces.filter((w: any) => w.name.toLowerCase().includes(mq) || w.path.toLowerCase().includes(mq)) : workspaces;
    masterItemsHtml =
      filtered.length === 0
        ? `<div class="empty-state">${L.noMatchWs}</div>`
        : filtered
            .map((w: any) => {
              const selected = w.path === state.selectedWorkspace;
              const hasDrift = w.mounted.some((m: any) => m.drifted);
              return `
                <button type="button" class="master-item" aria-selected="${selected}" data-action="select-ws" data-ws="${esc(w.path)}">
                  <span class="master-item-main">
                    ${hasDrift ? `<span class="dot-warn"></span>` : ""}
                    <span class="master-item-name" title="${esc(w.path)}">${esc(w.name)}</span>
                    ${w.source === "custom" ? `<span class="master-item-sub">${L.customTag}</span>` : ""}
                  </span>
                  <span class="master-count ${w.mounted.length > 0 ? "has-on" : ""}">${w.mounted.length}</span>
                </button>
              `;
            })
            .join("");

    mobileOptionsHtml = workspaces
      .map((w: any) => `<option value="${esc(w.path)}" ${w.path === state.selectedWorkspace ? "selected" : ""}>${esc(w.name)} (${w.mounted.length})</option>`)
      .join("");
  } else {
    const filtered = mq ? packs.filter((p: any) => `${p.displayName} ${p.id}`.toLowerCase().includes(mq)) : packs;
    masterItemsHtml =
      filtered.length === 0
        ? `<div class="empty-state">${L.noMatchPack}</div>`
        : filtered
            .map((p: any) => {
              const selected = p.id === state.selectedPack;
              const count = workspaces.filter((w: any) => w.mounted.some((m: any) => m.pack === p.id)).length;
              return `
                <button type="button" class="master-item" aria-selected="${selected}" data-action="select-pack" data-pack="${esc(p.id)}">
                  <span class="master-item-main">
                    <span class="master-item-name" title="${esc(p.id)}">${esc(p.displayName)}</span>
                  </span>
                  <span class="master-count ${count > 0 ? "has-on" : ""}">${count}</span>
                </button>
              `;
            })
            .join("");

    mobileOptionsHtml = packs
      .map((p: any) => {
        const count = workspaces.filter((w: any) => w.mounted.some((m: any) => m.pack === p.id)).length;
        return `<option value="${esc(p.id)}" ${p.id === state.selectedPack ? "selected" : ""}>${esc(p.displayName)} (${count})</option>`;
      })
      .join("");
  }

  const mobileBarHtml = `
    <div class="mobile-selector-bar">
      <select class="select-input" id="mobile-master-select">${mobileOptionsHtml}</select>
      ${isWsMode ? `<button type="button" class="btn" data-action="toggle-add-form">${state.showAddForm ? L.collapse : L.addBtn}</button>` : ""}
    </div>
  `;

  const selectedWsObj = workspaces.find((w: any) => w.path === state.selectedWorkspace);
  const selectedPackObj = packs.find((p: any) => p.id === state.selectedPack);
  const detailHtml = isWsMode ? renderWorkspaceDetail(d, selectedWsObj) : renderPackDetailView(d, selectedPackObj);

  // Modals
  const conflictModalHtml = state.pendingConflict
    ? `
      <div class="modal-backdrop" id="conflict-backdrop">
        <div class="modal" role="dialog" aria-modal="true">
          <h2 class="modal-title">${L.conflictTitle}</h2>
          <div class="modal-body">
            <p>${L.conflictDesc(esc(state.pendingConflict.packDisplayName), esc(state.pendingConflict.conflictingPacks.map((c: any) => c.displayName).join(", ")))}</p>
            <p>${L.conflictHint}</p>
          </div>
          <div class="modal-actions">
            <button type="button" class="btn" data-action="close-conflict" ${state.busyKey ? "disabled" : ""}>${L.cancel}</button>
            <button type="button" class="btn btn-danger" data-action="force-conflict" ${state.busyKey ? "disabled" : ""}>${L.forceEnable}</button>
            <button type="button" class="btn btn-primary" data-action="switch-conflict" ${state.busyKey ? "disabled" : ""}>${L.oneClickSwitch}</button>
          </div>
        </div>
      </div>
    `
    : "";

  const detailPack = state.detailPackId ? packs.find((p: any) => p.id === state.detailPackId) : null;
  const otherPacks = detailPack ? packs.filter((p: any) => p.id !== detailPack.id) : [];
  const packDetailModalHtml = detailPack
    ? `
      <div class="modal-backdrop" id="pack-detail-backdrop">
        <div class="modal" role="dialog" aria-modal="true">
          <h2 class="modal-title">${esc(detailPack.displayName)} (<code>${esc(detailPack.id)}</code>)</h2>
          <div class="modal-body">
            <div>${esc(detailPack.description || L.noDesc)}</div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <span class="badge">${L.skillCount(detailPack.skillCount)} · ${detailPack.descChars} chars</span>
              ${detailPack.presets?.length ? `<span class="badge">${L.presetsLabel} ${esc(detailPack.presets.join(" / "))}</span>` : ""}
              ${(detailPack.mcpServers || []).map((m: string) => `<span class="badge badge-info">MCP: ${esc(m)}</span>`).join("")}
            </div>
            ${
              otherPacks.length > 0
                ? `<div>
                    <div style="font-weight:600;margin-bottom:5px;color:var(--fg-1);">${L.conflictEditorTitle}</div>
                    <div class="conflict-picker">
                      ${otherPacks
                        .map(
                          (op: any) => `<label>
                            <input type="checkbox" class="conflict-chk" value="${esc(op.id)}" ${state.editConflictsDraft.has(op.id) ? "checked" : ""} />
                            <span>${esc(op.displayName)} (<code>${esc(op.id)}</code>)</span>
                          </label>`
                        )
                        .join("")}
                      <button type="button" class="btn btn-xs" data-action="save-conflicts" data-pack="${esc(detailPack.id)}" ${state.busyKey ? "disabled" : ""}>${L.saveConflicts}</button>
                    </div>
                  </div>`
                : ""
            }
            <div class="skills-grid">
              ${detailPack.skills
                .map(
                  (s: any) => `
                  <div class="skill-chip">
                    <span class="skill-chip-name">${esc(s.name)}</span>
                    <span class="skill-chip-desc">${esc(s.description || L.noDesc)}</span>
                  </div>`
                )
                .join("")}
            </div>
            <div style="padding-top:6px;border-top:1px solid var(--bd-2);display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
              <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;">
                <input type="checkbox" id="restore-remove-chk" ${state.restoreRemoveChecked ? "checked" : ""} />
                <span>${L.restoreRemoveChk}</span>
              </label>
              <button type="button" class="btn btn-xs btn-warn" data-action="restore-global" data-pack="${esc(detailPack.id)}" ${state.busyKey ? "disabled" : ""}>
                ${L.confirmRestoreBtn}
              </button>
            </div>
          </div>
          <div class="modal-actions">
            <button type="button" class="btn btn-primary" data-action="close-pack-detail">${L.close}</button>
          </div>
        </div>
      </div>
    `
    : "";

  const vaultModalHtml = state.showVaultModal
    ? `
      <div class="modal-backdrop" id="vault-modal-backdrop">
        <div class="modal" role="dialog" aria-modal="true">
          <h2 class="modal-title">${L.vaultModalTitle}</h2>
          <div class="seg-group" style="align-self:flex-start;">
            <button type="button" class="seg-btn" aria-pressed="${state.vaultModalTab === "migrate"}" data-action="set-vault-tab" data-tab="migrate">${L.tabMigrateGlobal} (${globalPlugins.length})</button>
            <button type="button" class="seg-btn" aria-pressed="${state.vaultModalTab === "import"}" data-action="set-vault-tab" data-tab="import">${L.tabImportLocal}</button>
          </div>
          ${
            state.vaultModalTab === "migrate"
              ? `<div class="modal-body">
                  <div>${L.migrateHint}</div>
                  <div class="radio-row">
                    <label><input type="radio" name="mig-mode" value="move" ${state.migrateMode === "move" ? "checked" : ""} /> ${L.modeMove}</label>
                    <label><input type="radio" name="mig-mode" value="copy" ${state.migrateMode === "copy" ? "checked" : ""} /> ${L.modeCopy}</label>
                  </div>
                  ${
                    globalPlugins.length === 0
                      ? `<div class="empty-state">${L.noGlobalFound}</div>`
                      : `<div class="vault-list-box">
                          ${globalPlugins
                            .map((gp: any) => {
                              const disabled = gp.alreadyInVault || gp.isSymlink || Boolean(state.busyKey);
                              return `
                                <div class="vault-list-row">
                                  <div style="min-width:0;flex:1;">
                                    <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
                                      <strong style="color:var(--fg-1);">${esc(gp.displayName)}</strong>
                                      <code>${esc(gp.id)}</code>
                                      <span class="badge">${L.skillCount(gp.skillCount)}</span>
                                      ${gp.mcpServers?.map((m: string) => `<span class="badge badge-info">MCP: ${esc(m)}</span>`).join("")}
                                    </div>
                                    <div style="font-size:11.5px;color:var(--fg-3);margin-top:2px;">${esc(gp.description || L.noDesc)}</div>
                                  </div>
                                  <div>
                                    ${
                                      gp.isSymlink
                                        ? `<span class="badge badge-danger">${L.symlinkBadge}</span>`
                                        : gp.alreadyInVault
                                        ? `<span class="badge badge-ok">${L.alreadyInVaultBadge}</span>`
                                        : `<button type="button" class="btn btn-xs btn-primary" data-action="migrate-global" data-plugin="${esc(gp.id)}" ${disabled ? "disabled" : ""}>${L.migrateAction}</button>`
                                    }
                                  </div>
                                </div>
                              `;
                            })
                            .join("")}
                        </div>`
                  }
                </div>`
              : `<form class="modal-body" id="import-local-form">
                  <div>${L.importHint}</div>
                  <input type="text" class="search-input" id="import-source-input" value="${esc(state.importSourcePath)}" placeholder="${esc(L.importPathPlaceholder)}" />
                  <input type="text" class="search-input" id="import-id-input" value="${esc(state.importPackId)}" placeholder="${esc(L.importIdPlaceholder)}" />
                  ${state.importError ? `<div class="add-form-error">${esc(state.importError)}</div>` : ""}
                  <div style="display:flex;justify-content:flex-end;">
                    <button type="submit" class="btn btn-primary" ${state.busyKey ? "disabled" : ""}>${L.importBtn}</button>
                  </div>
                </form>`
          }
          <div class="modal-actions">
            <button type="button" class="btn" data-action="close-vault-modal">${L.close}</button>
          </div>
        </div>
      </div>
    `
    : "";

  const clearModalHtml = state.confirmClearWs
    ? `
      <div class="modal-backdrop" id="clear-backdrop">
        <div class="modal" role="dialog" aria-modal="true">
          <h2 class="modal-title">${L.clearTitle}</h2>
          <div class="modal-body"><p>${L.clearBody(esc(state.confirmClearWs.name), state.confirmClearWs.mounted.length)}</p></div>
          <div class="modal-actions">
            <button type="button" class="btn" data-action="close-clear-ws" ${state.busyKey ? "disabled" : ""}>${L.cancel}</button>
            <button type="button" class="btn btn-danger" data-action="confirm-clear-ws" ${state.busyKey ? "disabled" : ""}>${L.confirmClear}</button>
          </div>
        </div>
      </div>
    `
    : "";

  const doctorModalHtml = state.showDoctorModal
    ? `
      <div class="modal-backdrop" id="doctor-backdrop">
        <div class="modal" role="dialog" aria-modal="true">
          <h2 class="modal-title">${L.doctorTitle}</h2>
          <div class="modal-body">
            <div>
              ${doctor.ok ? `<span class="badge badge-ok">${L.doctorOk(doctor.checkedPacks, doctor.checkedWorkspaces)}</span>` : `<span class="badge badge-danger">${L.doctorFail(doctor.issueCount)}</span>`}
            </div>
            <table class="doctor-table">
              <thead><tr><th>${L.colPack}</th><th>${L.colSkills}</th><th>${L.colChars}</th><th>${L.colHash}</th></tr></thead>
              <tbody>
                ${packs
                  .map(
                    (p: any) => `<tr><td><code>${esc(p.id)}</code></td><td>${p.skillCount}</td><td>${p.descChars}</td><td><code>${esc((p.hash || "-").slice(0, 12))}</code></td></tr>`
                  )
                  .join("")}
              </tbody>
            </table>
            ${doctor.issues.length > 0 ? `<div><strong>${L.issuesLabel}</strong><ul>${doctor.issues.map((i: any) => `<li>[${esc(i.level)}] ${esc(i.message)}</li>`).join("")}</ul></div>` : ""}
          </div>
          <div class="modal-actions">
            <button type="button" class="btn btn-primary" data-action="close-doctor">${L.close}</button>
          </div>
        </div>
      </div>
    `
    : "";

  appEl.innerHTML = `
    <div class="app-shell">
      ${headerHtml}
      ${infoStripHtml}
      ${mobileBarHtml}
      ${addFormHtml}
      <div class="split-layout">
        <aside class="master-pane">
          <div class="master-top">
            <input type="search" class="search-input" id="master-search" placeholder="${isWsMode ? L.searchWs : L.searchPack}" value="${esc(state.masterQuery)}" />
            ${isWsMode ? `<button type="button" class="btn btn-xs" data-action="toggle-add-form">${state.showAddForm ? L.collapse : L.addBtn}</button>` : ""}
          </div>
          <div class="master-list">${masterItemsHtml}</div>
        </aside>
        <section class="detail-pane">${detailHtml}</section>
      </div>
    </div>
    ${conflictModalHtml}
    ${packDetailModalHtml}
    ${vaultModalHtml}
    ${clearModalHtml}
    ${doctorModalHtml}
  `;

  const newMaster = document.querySelector(".master-list");
  if (newMaster) newMaster.scrollTop = prevMasterScroll;
  const newDetail = document.querySelector(".detail-scroll");
  if (newDetail) newDetail.scrollTop = prevDetailScroll;

  if (activeId) {
    const refocus = document.getElementById(activeId) as HTMLInputElement | null;
    if (refocus) {
      refocus.focus();
      if (typeof selStart === "number" && refocus.setSelectionRange) {
        try { refocus.setSelectionRange(selStart, selStart); } catch {}
      }
    }
  }
  renderToasts();
}

appEl.addEventListener("input", (e) => {
  const el = e.target as HTMLInputElement | null;
  if (!el) return;
  if (el.id === "master-search") { state.masterQuery = el.value; render(); }
  else if (el.id === "detail-search") { state.detailQuery = el.value; render(); }
  else if (el.id === "add-ws-input") { state.addInputValue = el.value; }
  else if (el.id === "import-source-input") { state.importSourcePath = el.value; }
  else if (el.id === "import-id-input") { state.importPackId = el.value; }
});

appEl.addEventListener("change", (e) => {
  const el = e.target as HTMLInputElement | null;
  if (!el) return;
  if (el.id === "mobile-master-select") {
    if (state.viewMode === "workspace") state.selectedWorkspace = el.value;
    else state.selectedPack = el.value;
    render();
  } else if (el.name === "mig-mode") {
    state.migrateMode = el.value === "copy" ? "copy" : "move";
  } else if (el.id === "restore-remove-chk") {
    state.restoreRemoveChecked = el.checked;
  } else if (el.classList.contains("conflict-chk")) {
    if (el.checked) state.editConflictsDraft.add(el.value);
    else state.editConflictsDraft.delete(el.value);
  }
});

appEl.addEventListener("submit", (e) => {
  const form = e.target as HTMLFormElement | null;
  if (!form) return;
  if (form.id === "add-ws-form") {
    e.preventDefault();
    const input = document.getElementById("add-ws-input") as HTMLInputElement | null;
    handleAddWorkspace(input ? input.value : "");
  } else if (form.id === "import-local-form") {
    e.preventDefault();
    handleImportLocal();
  }
});

appEl.addEventListener("click", (e) => {
  const target = e.target as HTMLElement | null;
  if (!target) return;

  if (target.id === "conflict-backdrop") { state.pendingConflict = null; render(); return; }
  if (target.id === "pack-detail-backdrop") { state.detailPackId = null; render(); return; }
  if (target.id === "vault-modal-backdrop") { state.showVaultModal = false; render(); return; }
  if (target.id === "clear-backdrop") { state.confirmClearWs = null; render(); return; }
  if (target.id === "doctor-backdrop") { state.showDoctorModal = false; render(); return; }

  const btn = target.closest("[data-action]") as HTMLElement | null;
  if (!btn) return;
  const action = btn.dataset.action;

  switch (action) {
    case "toggle-lang":
      state.lang = state.lang === "zh-CN" ? "en" : "zh-CN";
      render();
      break;
    case "set-view": {
      const nv = btn.dataset.view as "workspace" | "pack";
      if (nv !== state.viewMode) {
        state.viewMode = nv;
        state.masterQuery = "";
        state.detailQuery = "";
        state.detailFilter = "all";
        state.showAddForm = false;
        render();
      }
      break;
    }
    case "select-ws":
      state.selectedWorkspace = btn.dataset.ws || null;
      render();
      break;
    case "select-pack":
      state.selectedPack = btn.dataset.pack || null;
      render();
      break;
    case "set-filter":
      state.detailFilter = (btn.dataset.filter as any) || "all";
      render();
      break;
    case "refresh":
      refreshState(false, true);
      break;
    case "sync-all":
      handleSync("");
      break;
    case "sync-one":
      handleSync(btn.dataset.ws || "");
      break;
    case "open-doctor":
      handleDoctor();
      break;
    case "close-doctor":
      state.showDoctorModal = false;
      render();
      break;
    case "open-vault-modal":
      state.showVaultModal = true;
      state.importError = "";
      render();
      break;
    case "close-vault-modal":
      state.showVaultModal = false;
      render();
      break;
    case "set-vault-tab":
      state.vaultModalTab = btn.dataset.tab === "import" ? "import" : "migrate";
      render();
      break;
    case "migrate-global":
      handleMigrateGlobal(btn.dataset.plugin || "");
      break;
    case "open-pack-detail": {
      const pid = btn.dataset.pack || null;
      state.detailPackId = pid;
      state.restoreRemoveChecked = false;
      const pk = state.data?.packs?.find((x: any) => x.id === pid);
      state.editConflictsDraft = new Set(pk?.conflictsWith || []);
      render();
      break;
    }
    case "close-pack-detail":
      state.detailPackId = null;
      render();
      break;
    case "save-conflicts":
      handleSaveConflicts(btn.dataset.pack || "");
      break;
    case "restore-global":
      handleRestoreGlobal(btn.dataset.pack || "");
      break;
    case "ask-clear-ws":
      if (state.data) {
        state.confirmClearWs = state.data.workspaces.find((w: any) => w.path === state.selectedWorkspace) || null;
        render();
      }
      break;
    case "close-clear-ws":
      state.confirmClearWs = null;
      render();
      break;
    case "confirm-clear-ws":
      handleClearWorkspace();
      break;
    case "toggle-add-form":
      state.showAddForm = !state.showAddForm;
      state.addError = "";
      render();
      if (state.showAddForm) document.getElementById("add-ws-input")?.focus();
      break;
    case "toggle-pack":
      handleToggle(btn.dataset.ws || "", btn.dataset.pack || "", btn.dataset.enabled !== "true");
      break;
    case "copy-path":
      navigator.clipboard?.writeText(btn.dataset.path || "").then(
        () => showToast(t().copied),
        () => showToast(t().copyFailed, "err")
      );
      break;
    case "remove-ws":
      handleRemoveWorkspace(btn.dataset.ws || "");
      break;
    case "close-conflict":
      state.pendingConflict = null;
      render();
      break;
    case "switch-conflict":
      handleSwitchConflict(false);
      break;
    case "force-conflict":
      handleSwitchConflict(true);
      break;
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (state.pendingConflict) { state.pendingConflict = null; render(); }
    else if (state.detailPackId) { state.detailPackId = null; render(); }
    else if (state.showVaultModal) { state.showVaultModal = false; render(); }
    else if (state.confirmClearWs) { state.confirmClearWs = null; render(); }
    else if (state.showDoctorModal) { state.showDoctorModal = false; render(); }
  }
});

app.ontoolinput = () => {
  if (!state.data) {
    state.loading = true;
    render();
  }
};

app.ontoolresult = (result: any) => {
  if (result?.structuredContent) {
    updateStateData(result.structuredContent);
  }
};

app.onhostcontextchanged = (ctx) => {
  applyThemeContext(ctx);
};

async function init() {
  render();
  await app.connect();
  applyThemeContext(app.getHostContext());
  setTimeout(() => {
    if (!state.data) refreshState(true, false);
  }, 250);
}

init().catch((err) => {
  state.loading = false;
  appEl.innerHTML = `<div class="app-shell"><div class="empty-state">${esc(err?.message || err)}</div></div>`;
});
