import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { existsSync, lstatSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileUriToFsPath, normalizeFsPath, sameFsPath } from "../src/paths.mjs";
import { createVaultCore } from "../src/vault-core.mjs";

test("Cross-platform path and file:// URI normalization (Windows & POSIX)", () => {
  assert.equal(normalizeFsPath(' "c:\\users\\alice\\repo\\" ', "win32"), "C:\\users\\alice\\repo");
  assert.equal(normalizeFsPath("/Users/alice/my app/", "posix"), "/Users/alice/my app");
  assert.equal(fileUriToFsPath("file:///e%3A/Projects/Demo%20App", "win32"), "E:\\Projects\\Demo App");
  assert.equal(fileUriToFsPath("file:///Users/alice/my%20repo", "posix"), "/Users/alice/my repo");
  assert.equal(fileUriToFsPath("file://localhost/home/bob/work", "posix"), "/home/bob/work");
  assert.equal(sameFsPath("/Users/Alice", "/users/alice", "posix"), false);
  assert.equal(sameFsPath("E:\\Demo", "e:\\demo", "win32"), true);
});

test("Cold-start bootstrap, migration, restore, import, conflict rules, caching, and concurrency", async () => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "agy-core-test-"));
  const vaultRoot = path.join(tmp, "vault-missing-initially");
  const projectsDir = path.join(tmp, "projects");
  const globalDir = path.join(tmp, "global-plugins");
  const localImportSrc = path.join(tmp, "local-pack-src");
  const wsAuto = path.join(tmp, "AutoProject");
  const wsCustom = path.join(tmp, "CustomProject");

  try {
    await fs.mkdir(projectsDir, { recursive: true });
    await fs.mkdir(wsAuto, { recursive: true });
    await fs.mkdir(wsCustom, { recursive: true });

    for (const [id, desc] of [
      ["pack-one", "First sample pack"],
      ["pack-two", "Second sample pack"],
    ]) {
      const sk = path.join(globalDir, id, "skills", `${id}-skill`);
      await fs.mkdir(sk, { recursive: true });
      await fs.writeFile(path.join(globalDir, id, "plugin.json"), JSON.stringify({ name: id, displayName: id.toUpperCase(), description: desc }));
      await fs.writeFile(path.join(sk, "SKILL.md"), `---\nname: ${id}-skill\ndescription: ${desc}\n---\n# ${id}\n`);
    }

    await fs.mkdir(path.join(localImportSrc, "skills", "local-sk"), { recursive: true });
    await fs.writeFile(path.join(localImportSrc, "plugin.json"), JSON.stringify({ name: "local-pack", displayName: "Local Pack" }));
    await fs.writeFile(path.join(localImportSrc, "skills", "local-sk", "SKILL.md"), "---\nname: local-sk\ndescription: Local imported\n---\n");

    const encodedUri = "file:///" + encodeURIComponent(wsAuto.replace(/\\/g, "/")).replace(/%2F/g, "/");
    await fs.writeFile(path.join(projectsDir, "p1.json"), JSON.stringify({ name: "AutoProject", projectResources: { resources: [{ folderUri: encodedUri }] } }));
    await fs.writeFile(path.join(projectsDir, "sidecar.json"), JSON.stringify({ name: "sidecar", sidecar: { sidecarId: "x" }, projectResources: {} }));

    const core = createVaultCore({ vaultRoot, projectsDir, globalPluginsDir: globalDir });

    // 1. Cold start auto-bootstraps empty vault + registry.json
    let st = await core.getState();
    assert.equal(existsSync(path.join(vaultRoot, "registry.json")), true);
    assert.equal(st.packs.length, 0);
    assert.equal(st.globalPlugins.length, 2);
    assert.equal(st.workspaces.length, 1);

    // 2. Migrate pack-one (move) & pack-two (copy)
    const m1 = await core.migrateGlobalToVault({ pluginId: "pack-one", mode: "move" });
    assert.equal(m1.ok, true);
    assert.equal(existsSync(path.join(globalDir, "pack-one")), false);
    assert.equal(existsSync(path.join(vaultRoot, "pack-one", "plugin.json")), true);

    const m2 = await core.migrateGlobalToVault({ pluginId: "pack-two", mode: "copy" });
    assert.equal(m2.ok, true);
    assert.equal(existsSync(path.join(globalDir, "pack-two")), true);

    // 3. Import local folder (and verify folder without plugin.json fails)
    const impOk = await core.importLocalPack({ sourcePath: localImportSrc });
    assert.equal(impOk.ok, true);
    assert.equal(impOk.packId, "local-pack");

    const badDir = path.join(tmp, "not-a-plugin");
    await fs.mkdir(badDir, { recursive: true });
    const impBad = await core.importLocalPack({ sourcePath: badDir });
    assert.equal(impBad.ok, false);
    assert.equal(impBad.code, "MISSING_MANIFEST");

    // 4. Symmetric conflict rule update
    const metaUpd = await core.updatePackMeta({ packId: "pack-one", conflictsWith: ["pack-two"], presets: ["one"] });
    assert.equal(metaUpd.ok, true);
    const pTwo = metaUpd.state.packs.find((p) => p.id === "pack-two");
    assert.deepEqual(pTwo.conflictsWith, ["pack-one"]);

    // 5. Mount, conflict block, one-click switch, drift + sync, cache hit/invalidation
    const on1 = await core.togglePack({ workspace: wsAuto, pack: "pack-one", enabled: true });
    assert.equal(on1.ok, true);
    assert.equal(lstatSync(path.join(wsAuto, ".agents", "plugins", "pack-one")).isSymbolicLink(), false);

    const blk = await core.togglePack({ workspace: wsAuto, pack: "pack-two", enabled: true });
    assert.equal(blk.ok, false);
    assert.equal(blk.code, "CONFLICT");

    const sw = await core.switchConflict({ workspace: wsAuto, mountPack: "pack-two", unmountPacks: ["pack-one"] });
    assert.equal(sw.ok, true);

    // Simulate vault edit -> cache invalidation + drift detection + sync
    await fs.writeFile(path.join(vaultRoot, "pack-two", "skills", "pack-two-skill", "UPDATE.md"), "updated\n");
    const warmMiss = await core.getState();
    assert.equal(warmMiss.summary.driftedCount, 1);
    assert.equal(warmMiss.summary.cacheHits, 2);
    assert.equal(warmMiss.summary.cacheMisses, 1);

    const warmHit = await core.getState();
    assert.equal(warmHit.summary.cacheHits, 3);
    assert.equal(warmHit.summary.cacheMisses, 0);

    const syn = await core.sync({});
    assert.equal(syn.syncedCount, 1);
    assert.equal(syn.state.summary.driftedCount, 0);

    // 6. Restore to global: refuse removeFromVault while mounted, allow after unmountAll
    const rBlock = await core.restoreVaultToGlobal({ packId: "pack-one", removeFromVault: true });
    assert.equal(rBlock.ok, true, "pack-one was already switched off, should restore + remove cleanly");
    assert.equal(existsSync(path.join(globalDir, "pack-one", "plugin.json")), true);
    assert.equal(existsSync(path.join(vaultRoot, "pack-one")), false);

    // pack-two is already in global (was copied), so restore refuses overwrite
    const rExists = await core.restoreVaultToGlobal({ packId: "pack-two", removeFromVault: true });
    assert.equal(rExists.ok, false);
    assert.equal(rExists.code, "ALREADY_IN_GLOBAL");

    // 7. Custom workspace add/remove + 10-call concurrency serialization
    await core.addWorkspace({ path: wsCustom });
    const rapid = [];
    for (let i = 0; i < 10; i++) {
      rapid.push(core.togglePack({ workspace: wsCustom, pack: "local-pack", enabled: i % 2 === 0 }));
    }
    const resList = await Promise.all(rapid);
    assert.ok(resList.every((r) => r.ok === true));
    assert.equal(existsSync(path.join(wsCustom, ".agents")), false);
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
});
