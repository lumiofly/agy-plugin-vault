---
name: plugin-vault-manager
description: >-
  Manage workspace-scoped Antigravity plugins via the built-in Plugin Vault sidebar UI (open_vault_manager).
  Use when the user asks to configure per-workspace plugin whitelists, move heavy global plugins into an
  on-demand vault, switch mutually exclusive plugin packs, or sync/audit workspace plugins.
---

# Plugin Vault Manager

This plugin adds the **Plugin Vault** (`open_vault_manager`) MCP App directly into Antigravity's left sidebar and side-pane `+` menu.

## When to use

- When the user asks to open the workspace plugin whitelist / Plugin Vault manager, call `open_vault_manager`.
- All toggle, migration, conflict-resolution, restore, sync, and doctor actions run inside the UI via app-only tools (`visibility: ["app"]`) without bloating chat context.
- Changes made in the UI materialize directly under `<workspace>/.agents/plugins/<pack>/` (no symlinks) and take effect on new sessions in that workspace.
