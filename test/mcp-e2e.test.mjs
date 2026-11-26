import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("Zero-dependency bundled dist/server.mjs passes full MCP E2E outside repo with no node_modules", async () => {
  const sandbox = await fs.mkdtemp(path.join(os.tmpdir(), "agy-zerodep-e2e-"));
  const standaloneDir = path.join(sandbox, "isolated-plugin");
  const distCopyDir = path.join(standaloneDir, "dist");
  const vaultRoot = path.join(sandbox, "vault");
  const projectsDir = path.join(sandbox, "projects");
  const globalDir = path.join(sandbox, "global");
  const wsDir = path.join(sandbox, "MyProject");

  try {
    await fs.mkdir(distCopyDir, { recursive: true });
    await fs.mkdir(projectsDir, { recursive: true });
    await fs.mkdir(wsDir, { recursive: true });

    // Copy ONLY pre-built dist artifacts to prove zero runtime dependencies
    await fs.copyFile(path.join(repoRoot, "dist", "server.mjs"), path.join(distCopyDir, "server.mjs"));
    await fs.copyFile(path.join(repoRoot, "dist", "app.html"), path.join(distCopyDir, "app.html"));

    // Create 2 mock global plugins & 1 Antigravity project URI
    for (const id of ["alpha-pack", "beta-pack"]) {
      const sk = path.join(globalDir, id, "skills", `${id}-sk`);
      await fs.mkdir(sk, { recursive: true });
      await fs.writeFile(path.join(globalDir, id, "plugin.json"), JSON.stringify({ name: id, displayName: id }));
      await fs.writeFile(path.join(sk, "SKILL.md"), `---\nname: ${id}-sk\ndescription: Skill ${id}\n---\n`);
    }
    const uri = "file:///" + encodeURIComponent(wsDir.replace(/\\/g, "/")).replace(/%2F/g, "/");
    await fs.writeFile(path.join(projectsDir, "p1.json"), JSON.stringify({ name: "MyProject", projectResources: { resources: [{ folderUri: uri }] } }));

    const transport = new StdioClientTransport({
      command: "node",
      args: [path.join(distCopyDir, "server.mjs")],
      env: {
        ...process.env,
        AGY_VAULT_ROOT: vaultRoot,
        AGY_VAULT_REGISTRY: path.join(vaultRoot, "registry.json"),
        AGY_PROJECTS_DIR: projectsDir,
        AGY_GLOBAL_PLUGINS_DIR: globalDir,
      },
      stderr: "pipe",
    });

    const client = new Client({ name: "zero-dep-e2e", version: "1.0.0" });
    await client.connect(transport);
    try {
      const { tools } = await client.listTools();
      const openTool = tools.find((t) => t.name === "open_vault_manager");
      assert.ok(openTool);
      assert.equal(openTool._meta?.ui?.resourceUri, "ui://vault-manager/app.html");
      const entrypoints = openTool._meta?.["com.google.antigravity/ui"]?.entrypoints || [];
      assert.ok(entrypoints.some((e) => e.type === "global"));
      assert.ok(entrypoints.some((e) => e.type === "aux_pane"));

      const expectedAppTools = [
        "vault_get_state",
        "vault_toggle_pack",
        "vault_switch_conflict",
        "vault_unmount_all",
        "vault_add_workspace",
        "vault_remove_workspace",
        "vault_sync",
        "vault_doctor",
        "vault_migrate_global",
        "vault_restore_global",
        "vault_import_local",
        "vault_update_pack_meta",
      ];
      for (const name of expectedAppTools) {
        const t = tools.find((x) => x.name === name);
        assert.ok(t, `Missing tool: ${name}`);
        assert.deepEqual(t._meta?.ui?.visibility, ["app"], `${name} must have visibility: ["app"]`);
      }

      const resRead = await client.readResource({ uri: "ui://vault-manager/app.html" });
      assert.equal(resRead.contents[0].mimeType, "text/html;profile=mcp-app");
      assert.ok(resRead.contents[0].text.length > 5000);

      // Cold start open_vault_manager({})
      const openRes = await client.callTool({ name: "open_vault_manager", arguments: {} });
      assert.equal(openRes.structuredContent.summary.totalPacks, 0);
      assert.equal(openRes.structuredContent.summary.totalGlobalPlugins, 2);

      // Migrate both, set conflict, toggle, switch, clear, restore, doctor
      const m1 = await client.callTool({ name: "vault_migrate_global", arguments: { pluginId: "alpha-pack", mode: "move" } });
      assert.equal(m1.structuredContent.ok, true);
      const m2 = await client.callTool({
        name: "vault_migrate_global",
        arguments: { pluginId: "beta-pack", mode: "copy", conflictsWith: ["alpha-pack"] },
      });
      assert.equal(m2.structuredContent.ok, true);

      const tOn = await client.callTool({ name: "vault_toggle_pack", arguments: { workspace: wsDir, pack: "alpha-pack", enabled: true } });
      assert.equal(tOn.structuredContent.ok, true);

      const tConf = await client.callTool({ name: "vault_toggle_pack", arguments: { workspace: wsDir, pack: "beta-pack", enabled: true } });
      assert.equal(tConf.structuredContent.ok, false);
      assert.equal(tConf.structuredContent.code, "CONFLICT");

      const sw = await client.callTool({
        name: "vault_switch_conflict",
        arguments: { workspace: wsDir, mountPack: "beta-pack", unmountPacks: ["alpha-pack"] },
      });
      assert.equal(sw.structuredContent.ok, true);

      const clr = await client.callTool({ name: "vault_unmount_all", arguments: { workspace: wsDir } });
      assert.equal(clr.structuredContent.removedCount, 1);

      const rst = await client.callTool({ name: "vault_restore_global", arguments: { packId: "alpha-pack", removeFromVault: true } });
      assert.equal(rst.structuredContent.ok, true);

      const doc = await client.callTool({ name: "vault_doctor", arguments: {} });
      assert.equal(doc.structuredContent.ok, true);
    } finally {
      await client.close();
    }
  } finally {
    await fs.rm(sandbox, { recursive: true, force: true });
  }
});
