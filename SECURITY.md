# Security Policy

## Scope & Guarantees

`agy-plugin-vault` operates strictly on local Antigravity configuration directories (`~/.gemini/plugin-vault/`, `~/.gemini/config/plugins/`, and `<workspace>/.agents/plugins/`):

- **Zero external network calls**: Neither the MCP server nor the sandboxed HTML UI (`default-src 'none'`) performs network requests.
- **No symlinks or junctions**: Packs are materialized as plain directory copies and never follow or delete symlinks.
- **Ownership markers**: Only workspace plugin folders containing `.vault-managed.json` with `managedBy` equal to `agy-plugin-vault` (or legacy `agy-vault`) can be overwritten or removed by unmount/clear actions. Manual plugins are always preserved.
- **Verified staged moves**: Migrating a global plugin to the vault or restoring a pack to global first copies to a staging folder, verifies a full SHA-256 content hash match, atomically renames into place, and only then removes the source folder.

## Reporting Issues

If you discover a path-handling or deletion-safety bug, please open a minimal reproducible issue without attaching sensitive credentials or private file contents.
