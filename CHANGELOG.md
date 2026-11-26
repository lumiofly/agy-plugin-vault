# Changelog

## v1.0.0

- Initial public release of `agy-plugin-vault`.
- Cross-platform support (Windows, macOS, Linux) using `os.homedir()` and platform-aware path/URI normalization.
- Master-Detail UI with dual views (**By Workspace** / **By Pack**), responsive narrow side-pane selector, conflict resolution modal, and EN / 简体中文 switcher.
- Cold-start vault onboarding: migrate existing global plugins (`move` or `copy` with SHA-256 staging verification), import local plugin folders, edit mutual-exclusion rules, and restore packs back to global.
- Zero runtime dependencies (`dist/server.mjs` and single-file `dist/app.html` pre-bundled).
