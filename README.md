<div align="center">

<img src="assets/logo.svg" alt="agy-plugin-vault logo" width="76" />

# agy-plugin-vault

**Per-Workspace Plugin Whitelist Manager (Native MCP App) for Google Antigravity**

English · [简体中文](README.zh-CN.md) · [Security Policy](SECURITY.md) · [Changelog](CHANGELOG.md)

</div>

<br />

`agy-plugin-vault` is a **zero-runtime-dependency, native MCP App** plugin for **Google Antigravity** (Desktop & IDE). It puts a clean **Plugin Vault** dashboard directly inside Antigravity's left sidebar and side-pane `+` menu so you can enable, isolate, sync, and migrate domain-specific plugins **per workspace** — without patching `app.asar` or bloating every conversation with unrelated global skills and MCP servers.

---

## Preview

| By Workspace (Dark Theme) | By Pack (Light Theme) |
| :---: | :---: |
| <img src="assets/preview-dark.png" alt="Plugin Vault - By Workspace (Dark Theme)" width="100%" /> | <img src="assets/preview-light.png" alt="Plugin Vault - By Pack (Light Theme)" width="100%" /> |

---

## Why This Exists

By default, plugins under `~/.gemini/config/plugins/` load globally across every workspace. When you accumulate specialized plugins (competitive math, reverse engineering, frontend design kits, codebase graph indexers, etc.), keeping them all enabled globally bloats your skill budget and causes unintended triggers across unrelated projects.

`agy-plugin-vault` solves this cleanly with a two-tier workflow:

- **Zero ASAR patching**: Ships as a standard Antigravity plugin with an embedded MCP App (`global` sidebar + `aux_pane`), so client updates never wipe it.
- **Strict workspace isolation**: Enabled packs are materialized cleanly under `<workspace>/.agents/plugins/<pack>/` with zero symlinks or Windows junctions (verified natively by Antigravity without requiring `.git`).
- **One-click cold-start migration**: Already have heavy global plugins? Move or copy them from `~/.gemini/config/plugins/` into `~/.gemini/plugin-vault/` directly inside the UI — staged, SHA-256 hash-verified, and reversible back to global at any time.
- **Master-Detail + Dual Views**: Switch between **By Workspace** (configure packs for one project) and **By Pack** (batch-assign one pack across all projects), plus automatic dropdown collapse for narrow side panes (`<= 640px`).
- **Mutual-exclusion & drift protection**: Mark conflicting packs right in the UI, resolve conflicts with **One-Click Switch**, and keep workspace copies synced with `mtime+size` caching + SHA-256 drift checks.
- **Zero runtime dependencies**: Pre-bundled `dist/server.mjs` and single-file inline `dist/app.html` (`default-src 'none'` CSP compliant). End users only need **Node.js >= 20**.

---

## Quick Start

### Option 1: Install via Antigravity CLI

```bash
agy plugin install https://github.com/lumiofly/agy-plugin-vault
```

### Option 2: Direct Clone (macOS / Linux / Windows)

Antigravity automatically discovers plugins inside `~/.gemini/config/plugins/`:

**macOS / Linux:**
```bash
git clone https://github.com/lumiofly/agy-plugin-vault.git ~/.gemini/config/plugins/agy-plugin-vault
```

**Windows (PowerShell):**
```powershell
git clone https://github.com/lumiofly/agy-plugin-vault.git "$HOME\.gemini\config\plugins\agy-plugin-vault"
```

> No `npm install` or build step is required — pre-built bundles are committed under `dist/`.

### Opening the UI

1. Restart Antigravity (or refresh MCP servers) so `agy-plugin-vault` connects.
2. Click **Plugin Vault** in the left sidebar (or open it from the side pane **`+`** menu, or ask the agent to open `open_vault_manager`).
3. On first launch (empty vault), click **Migrate or Import Plugins** to move heavy global plugins from `~/.gemini/config/plugins/` into `~/.gemini/plugin-vault/` or import any local folder containing `plugin.json`.
4. Toggle packs per workspace; start a new session in that workspace to load its active plugins.

---

## Safety Model

- **Staged SHA-256 verification**: Moving global plugins or restoring vault packs always copies to a staging folder, verifies identical SHA-256 hashes across all files, atomically renames into place, and only then removes the source.
- **Unmanaged plugin protection**: Workspace plugin directories under `.agents/plugins/` without a `.vault-managed.json` (`managedBy: "agy-plugin-vault"` or `"agy-vault"`) marker are never overwritten or deleted by Toggle Off / Clear.
- **No symlinks or junctions**: Refuses symbolic links/junctions inside managed directories to prevent recursive-delete accidents.
- **Self-migration guard**: Refuses to migrate `agy-plugin-vault` itself.
- **Atomic JSON writes**: `registry.json` and `.vault-managed.json` are written via temporary files + atomic rename.

---

## Architecture & Context Hygiene

- `open_vault_manager` is the single model-visible entrypoint (`global` + `aux_pane`).
- All 12 backend action tools (`vault_get_state`, `vault_toggle_pack`, `vault_switch_conflict`, `vault_unmount_all`, `vault_add_workspace`, `vault_remove_workspace`, `vault_sync`, `vault_doctor`, `vault_migrate_global`, `vault_restore_global`, `vault_import_local`, `vault_update_pack_meta`) use `_meta.ui.visibility: ["app"]`, keeping them hidden from the model's tool prompt.
- Workspace auto-discovery reads `~/.gemini/config/projects/*.json` (skipping `sidecar` entries and decoding both Windows and POSIX `file://` URIs) and merges any user-added custom folders from `registry.json`.

---

## Development & Verification

```bash
npm install
npm run build     # Rebuilds dist/app.html and zero-dep dist/server.mjs
npm test          # Runs safety, cross-platform core, zero-dep stdio MCP E2E, and privacy audits
```

---

## License

[MIT](LICENSE)
