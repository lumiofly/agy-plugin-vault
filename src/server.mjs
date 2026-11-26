import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  RESOURCE_MIME_TYPE,
  registerAppResource,
  registerAppTool,
} from "@modelcontextprotocol/ext-apps/server";
import { z } from "zod";
import { createVaultCore } from "./vault-core.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
// Support both bundled dist/server.mjs and unbundled src/server.mjs execution
const repoRoot = path.resolve(here, "..");
const APP_URI = "ui://vault-manager/app.html";

const core = createVaultCore({
  vaultRoot: process.env.AGY_VAULT_ROOT,
  registryPath: process.env.AGY_VAULT_REGISTRY,
  projectsDir: process.env.AGY_PROJECTS_DIR,
  globalPluginsDir: process.env.AGY_GLOBAL_PLUGINS_DIR,
  selfPluginRoot: repoRoot,
});

const appHtmlPath = process.env.AGY_VAULT_APP_HTML
  ? path.resolve(process.env.AGY_VAULT_APP_HTML)
  : path.join(repoRoot, "dist", "app.html");

const server = new McpServer(
  {
    name: "agy-plugin-vault",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
      resources: {},
    },
  }
);

registerAppResource(
  server,
  "Plugin Vault Manager",
  APP_URI,
  {
    description: "Interactive per-workspace Antigravity plugin whitelist manager.",
    _meta: {
      ui: {
        prefersBorder: false,
      },
    },
  },
  async () => {
    const html = await fs.readFile(appHtmlPath, "utf8");
    return {
      contents: [
        {
          uri: APP_URI,
          mimeType: RESOURCE_MIME_TYPE,
          text: html,
          _meta: {
            ui: {
              prefersBorder: false,
            },
          },
        },
      ],
    };
  }
);

function okResult(text, structuredContent) {
  return {
    content: [{ type: "text", text }],
    structuredContent,
  };
}

function errResult(error) {
  const msg = error instanceof Error ? error.message : String(error);
  return {
    isError: true,
    content: [{ type: "text", text: msg }],
  };
}

registerAppTool(
  server,
  "open_vault_manager",
  {
    title: "Plugin Vault",
    description:
      "Open the interactive Plugin Vault UI in Antigravity's sidebar or side pane to whitelist plugins per workspace, switch conflicting packs, and migrate global plugins into the vault.",
    inputSchema: {},
    _meta: {
      ui: {
        resourceUri: APP_URI,
      },
      "com.google.antigravity/ui": {
        entrypoints: [
          { type: "global", title: "Plugin Vault" },
          { type: "aux_pane", title: "Plugin Vault" },
        ],
      },
    },
  },
  async () => {
    try {
      const state = await core.getState();
      const s = state.summary;
      return okResult(
        `Plugin Vault loaded: ${s.totalWorkspaces} workspace(s) (${s.mountedWorkspaces} mounted), ${s.totalPacks} vault pack(s) / ${s.totalVaultSkills} skill(s), ${s.totalGlobalPlugins} global plugin(s) available to migrate.`,
        state
      );
    } catch (e) {
      return errResult(e);
    }
  }
);

const APP_ONLY_META = {
  ui: {
    visibility: ["app"],
  },
};

registerAppTool(
  server,
  "vault_get_state",
  {
    title: "Get Vault State",
    description: "App-only: fetch current vault and workspace state.",
    inputSchema: {
      forceRehash: z.boolean().optional(),
    },
    _meta: APP_ONLY_META,
  },
  async ({ forceRehash } = {}) => {
    try {
      const state = await core.getState({ forceRehash: Boolean(forceRehash) });
      return okResult("ok", state);
    } catch (e) {
      return errResult(e);
    }
  }
);

registerAppTool(
  server,
  "vault_toggle_pack",
  {
    title: "Toggle Workspace Pack",
    description: "App-only: mount or unmount a vault pack in a workspace.",
    inputSchema: {
      workspace: z.string().min(1),
      pack: z.string().min(1),
      enabled: z.boolean(),
      force: z.boolean().optional(),
    },
    _meta: APP_ONLY_META,
  },
  async ({ workspace, pack, enabled, force }) => {
    try {
      const res = await core.togglePack({ workspace, pack, enabled, force: Boolean(force) });
      return okResult(res.message || res.error || "ok", res);
    } catch (e) {
      return errResult(e);
    }
  }
);

registerAppTool(
  server,
  "vault_switch_conflict",
  {
    title: "Switch Conflicting Packs",
    description: "App-only: unmount conflicting pack(s) and mount target pack.",
    inputSchema: {
      workspace: z.string().min(1),
      mountPack: z.string().min(1),
      unmountPacks: z.array(z.string()),
    },
    _meta: APP_ONLY_META,
  },
  async ({ workspace, mountPack, unmountPacks }) => {
    try {
      const res = await core.switchConflict({ workspace, mountPack, unmountPacks });
      return okResult(res.message || res.error || "ok", res);
    } catch (e) {
      return errResult(e);
    }
  }
);

registerAppTool(
  server,
  "vault_unmount_all",
  {
    title: "Clear Workspace Managed Packs",
    description: "App-only: unmount all vault-managed packs from a workspace.",
    inputSchema: {
      workspace: z.string().min(1),
    },
    _meta: APP_ONLY_META,
  },
  async ({ workspace }) => {
    try {
      const res = await core.unmountAll({ workspace });
      return okResult(res.message || res.error || "ok", res);
    } catch (e) {
      return errResult(e);
    }
  }
);

registerAppTool(
  server,
  "vault_add_workspace",
  {
    title: "Add Custom Workspace",
    description: "App-only: register a local directory in the workspace list.",
    inputSchema: {
      path: z.string().min(1),
    },
    _meta: APP_ONLY_META,
  },
  async ({ path: wsPath }) => {
    try {
      const res = await core.addWorkspace({ path: wsPath });
      return okResult(res.message || res.error || "ok", res);
    } catch (e) {
      return errResult(e);
    }
  }
);

registerAppTool(
  server,
  "vault_remove_workspace",
  {
    title: "Remove Custom Workspace",
    description: "App-only: remove an unmounted custom workspace from the list.",
    inputSchema: {
      path: z.string().min(1),
    },
    _meta: APP_ONLY_META,
  },
  async ({ path: wsPath }) => {
    try {
      const res = await core.removeWorkspace({ path: wsPath });
      return okResult(res.message || res.error || "ok", res);
    } catch (e) {
      return errResult(e);
    }
  }
);

registerAppTool(
  server,
  "vault_sync",
  {
    title: "Sync Vault Packs",
    description: "App-only: sync drifted vault packs to mounted workspaces.",
    inputSchema: {
      workspace: z.string().optional(),
    },
    _meta: APP_ONLY_META,
  },
  async ({ workspace } = {}) => {
    try {
      const res = await core.sync({ workspace: workspace || "" });
      return okResult(res.message || "ok", res);
    } catch (e) {
      return errResult(e);
    }
  }
);

registerAppTool(
  server,
  "vault_doctor",
  {
    title: "Run Vault Doctor",
    description: "App-only: validate all vault packs and workspace sync health.",
    inputSchema: {},
    _meta: APP_ONLY_META,
  },
  async () => {
    try {
      const res = await core.doctor();
      return okResult(res.ok ? "ok" : "issues found", res);
    } catch (e) {
      return errResult(e);
    }
  }
);

registerAppTool(
  server,
  "vault_migrate_global",
  {
    title: "Migrate Global Plugin to Vault",
    description: "App-only: move or copy a global plugin into the on-demand vault with SHA-256 verification.",
    inputSchema: {
      pluginId: z.string().min(1),
      mode: z.enum(["move", "copy"]).optional(),
      conflictsWith: z.array(z.string()).optional(),
      presets: z.array(z.string()).optional(),
    },
    _meta: APP_ONLY_META,
  },
  async ({ pluginId, mode, conflictsWith, presets }) => {
    try {
      const res = await core.migrateGlobalToVault({
        pluginId,
        mode: mode || "move",
        conflictsWith: conflictsWith || [],
        presets: presets || [],
      });
      return okResult(res.message || res.error || "ok", res);
    } catch (e) {
      return errResult(e);
    }
  }
);

registerAppTool(
  server,
  "vault_restore_global",
  {
    title: "Restore Pack to Global Plugins",
    description: "App-only: copy or move a vault pack back into global plugins.",
    inputSchema: {
      packId: z.string().min(1),
      removeFromVault: z.boolean().optional(),
    },
    _meta: APP_ONLY_META,
  },
  async ({ packId, removeFromVault }) => {
    try {
      const res = await core.restoreVaultToGlobal({
        packId,
        removeFromVault: Boolean(removeFromVault),
      });
      return okResult(res.message || res.error || "ok", res);
    } catch (e) {
      return errResult(e);
    }
  }
);

registerAppTool(
  server,
  "vault_import_local",
  {
    title: "Import Local Plugin Folder",
    description: "App-only: import a local plugin directory into the vault.",
    inputSchema: {
      sourcePath: z.string().min(1),
      packId: z.string().optional(),
    },
    _meta: APP_ONLY_META,
  },
  async ({ sourcePath, packId }) => {
    try {
      const res = await core.importLocalPack({
        sourcePath,
        packId: packId || "",
      });
      return okResult(res.message || res.error || "ok", res);
    } catch (e) {
      return errResult(e);
    }
  }
);

registerAppTool(
  server,
  "vault_update_pack_meta",
  {
    title: "Update Vault Pack Metadata",
    description: "App-only: update conflict rules and presets for a vault pack.",
    inputSchema: {
      packId: z.string().min(1),
      conflictsWith: z.array(z.string()).optional(),
      presets: z.array(z.string()).optional(),
    },
    _meta: APP_ONLY_META,
  },
  async ({ packId, conflictsWith, presets }) => {
    try {
      const res = await core.updatePackMeta({ packId, conflictsWith, presets });
      return okResult(res.message || res.error || "ok", res);
    } catch (e) {
      return errResult(e);
    }
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);
