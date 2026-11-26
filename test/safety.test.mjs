import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  assertNotSymlink,
  assertSafeDirectChild,
  assertValidPackId,
} from "../src/paths.mjs";
import { createVaultCore } from "../src/vault-core.mjs";

test("assertValidPackId blocks traversal, separators, dots, and Windows reserved names", () => {
  assert.equal(assertValidPackId("valid-pack_1.0"), "valid-pack_1.0");
  for (const bad of ["", ".", "..", "../evil", "a/b", "a\\b", "-leading-dash", "CON", "con.txt", "NUL", "COM1", "LPT9", "a".repeat(65)]) {
    assert.throws(() => assertValidPackId(bad), /Invalid|reserved/i, `Expected rejection for '${bad}'`);
  }
});

test("assertSafeDirectChild blocks traversal, parent-self, and nested grandchildren", () => {
  const parent = path.resolve(os.tmpdir(), "vault-parent");
  const valid = assertSafeDirectChild(parent, path.join(parent, "pack-a"));
  assert.equal(path.basename(valid), "pack-a");

  assert.throws(() => assertSafeDirectChild(parent, parent), /equals parent/i);
  assert.throws(() => assertSafeDirectChild(parent, path.dirname(parent)), /traversal/i);
  assert.throws(() => assertSafeDirectChild(parent, path.join(parent, "a", "b")), /traversal/i);
});

test("Symlink guard, self-migration block, unmanaged protection, and staging hygiene", async () => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "agy-safety-test-"));
  const vaultRoot = path.join(tmp, "vault");
  const projectsDir = path.join(tmp, "projects");
  const globalDir = path.join(tmp, "global-plugins");
  const selfDir = path.join(globalDir, "agy-plugin-vault");
  const customAliasSelf = path.join(globalDir, "my-self-install");
  const ws = path.join(tmp, "ws");

  try {
    await fs.mkdir(projectsDir, { recursive: true });
    await fs.mkdir(selfDir, { recursive: true });
    await fs.mkdir(customAliasSelf, { recursive: true });
    await fs.mkdir(ws, { recursive: true });
    await fs.writeFile(path.join(selfDir, "plugin.json"), '{"name":"agy-plugin-vault"}');
    await fs.writeFile(path.join(customAliasSelf, "plugin.json"), '{"name":"agy-plugin-vault"}');

    const core = createVaultCore({
      vaultRoot,
      projectsDir,
      globalPluginsDir: globalDir,
      selfPluginRoot: customAliasSelf,
    });

    // 1. Refuse migrating self by ID or by selfPluginRoot path
    const self1 = await core.migrateGlobalToVault({ pluginId: "agy-plugin-vault", mode: "move" });
    assert.equal(self1.ok, false);
    assert.equal(self1.code, "CANNOT_MIGRATE_SELF");

    const self2 = await core.migrateGlobalToVault({ pluginId: "my-self-install", mode: "move" });
    assert.equal(self2.ok, false);
    assert.equal(self2.code, "CANNOT_MIGRATE_SELF");
    assert.equal(existsSync(selfDir), true);
    assert.equal(existsSync(customAliasSelf), true);

    // 2. Traversal IDs fail cleanly across operations
    await assert.rejects(() => core.togglePack({ workspace: ws, pack: "../escape", enabled: true }));
    await assert.rejects(() => core.migrateGlobalToVault({ pluginId: "../escape", mode: "move" }));
    await assert.rejects(() => core.restoreVaultToGlobal({ packId: "CON" }));

    // 3. Symlink guard (try creating a directory symlink or junction on Windows; skip gracefully if OS denies symlink privilege)
    const linkTarget = path.join(tmp, "link-target");
    const symGlobal = path.join(globalDir, "sym-plugin");
    await fs.mkdir(linkTarget, { recursive: true });
    await fs.writeFile(path.join(linkTarget, "plugin.json"), '{"name":"sym-plugin"}');
    let linkCreated = false;
    try {
      await fs.symlink(linkTarget, symGlobal, process.platform === "win32" ? "junction" : "dir");
      linkCreated = true;
    } catch {
      linkCreated = false;
    }
    if (linkCreated) {
      await assert.rejects(() => assertNotSymlink(symGlobal), /symbolic link/i);
      await assert.rejects(() => core.migrateGlobalToVault({ pluginId: "sym-plugin", mode: "move" }), /symbolic link/i);
      assert.equal(existsSync(path.join(linkTarget, "plugin.json")), true, "Symlink target must remain intact");
      const st = await core.getState();
      const listed = st.globalPlugins.find((g) => g.id === "sym-plugin");
      assert.equal(listed?.isSymlink, true);
    }

    // 4. Unmanaged manual plugin in workspace must never be overwritten or deleted
    const goodGlobal = path.join(globalDir, "safe-pack");
    await fs.mkdir(path.join(goodGlobal, "skills", "s1"), { recursive: true });
    await fs.writeFile(path.join(goodGlobal, "plugin.json"), '{"name":"safe-pack"}');
    await fs.writeFile(path.join(goodGlobal, "skills", "s1", "SKILL.md"), "---\nname: s1\ndescription: Safe\n---\n");

    const mig = await core.migrateGlobalToVault({ pluginId: "safe-pack", mode: "move" });
    assert.equal(mig.ok, true);
    assert.equal(existsSync(goodGlobal), false);

    const manualWsPlugin = path.join(ws, ".agents", "plugins", "safe-pack");
    await fs.mkdir(manualWsPlugin, { recursive: true });
    await fs.writeFile(path.join(manualWsPlugin, "plugin.json"), '{"name":"manual"}');

    const overRes = await core.togglePack({ workspace: ws, pack: "safe-pack", enabled: true });
    assert.equal(overRes.ok, false);
    assert.equal(overRes.code, "UNMANAGED");

    const delRes = await core.togglePack({ workspace: ws, pack: "safe-pack", enabled: false });
    assert.equal(delRes.ok, false);
    assert.equal(delRes.code, "UNMANAGED");

    const clrRes = await core.unmountAll({ workspace: ws });
    assert.equal(clrRes.ok, true);
    assert.equal(existsSync(path.join(manualWsPlugin, "plugin.json")), true);

    // 5. Reject importing vaultRoot or an ancestor containing vaultRoot
    const impSelfVault = await core.importLocalPack({ sourcePath: vaultRoot });
    assert.equal(impSelfVault.ok, false);
    assert.equal(impSelfVault.code, "UNSAFE_SOURCE");

    const impParentVault = await core.importLocalPack({ sourcePath: path.dirname(vaultRoot) });
    assert.equal(impParentVault.ok, false);
    assert.equal(impParentVault.code, "UNSAFE_SOURCE");

    // 6. Nested symlink inside source vault pack must reject before deleting an existing mounted copy
    await fs.rm(manualWsPlugin, { recursive: true, force: true });
    const mountOk = await core.togglePack({ workspace: ws, pack: "safe-pack", enabled: true });
    assert.equal(mountOk.ok, true);
    const mountedJson = path.join(manualWsPlugin, "plugin.json");
    assert.equal(existsSync(mountedJson), true);

    const badSrcNestedLink = path.join(vaultRoot, "safe-pack", "nested-link");
    let nestedLinkCreated = false;
    try {
      await fs.symlink(linkTarget, badSrcNestedLink, process.platform === "win32" ? "junction" : "dir");
      nestedLinkCreated = true;
    } catch {
      nestedLinkCreated = false;
    }
    if (nestedLinkCreated) {
      try {
        await assert.rejects(() => core.togglePack({ workspace: ws, pack: "safe-pack", enabled: true }), /Symbolic link/i);
        assert.equal(existsSync(mountedJson), true, "Existing mounted copy must remain intact if source pack is rejected");
      } finally {
        await fs.unlink(badSrcNestedLink).catch(() => fs.rm(badSrcNestedLink, { recursive: true, force: true }));
      }
    }

    // 7. Verify no leftover .staging-* or .tmp-* files in vault or globalDir
    for (const dir of [vaultRoot, globalDir]) {
      const names = await fs.readdir(dir);
      assert.equal(names.some((n) => n.startsWith(".staging-") || n.includes(".tmp-")), false, `Leftover temp artifact in ${dir}`);
    }
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
});
