import crypto from "node:crypto";
import fs from "node:fs/promises";
import { existsSync, readdirSync, statSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  assertNotSymlink,
  assertSafeDirectChild,
  assertValidPackId,
  atomicWriteJson,
  fileUriToFsPath,
  normalizeFsPath,
  sameFsPath,
} from "./paths.mjs";

const MANAGED_MARKERS = new Set(["agy-plugin-vault", "agy-vault"]);

function getDefaultPaths() {
  const home = os.homedir();
  return {
    vaultRoot: path.join(home, ".gemini", "plugin-vault"),
    projectsDir: path.join(home, ".gemini", "config", "projects"),
    globalPluginsDir: path.join(home, ".gemini", "config", "plugins"),
  };
}

async function readJsonSafe(filePath) {
  const raw = await fs.readFile(filePath, "utf8");
  const clean = raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw;
  return JSON.parse(clean);
}

function parseSkillFrontmatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) {
    return { name: null, description: null, descChars: 0, errors: ["Missing YAML frontmatter"] };
  }
  const fm = m[1];
  const errors = [];

  const nameMatch = fm.match(/^name:\s*(.+?)\s*$/m);
  const name = nameMatch ? nameMatch[1].trim().replace(/^['"]|['"]$/g, "") : null;
  if (!name) errors.push("Missing frontmatter 'name'");

  const descMatch = fm.match(/(?:^|\r?\n)description:\s*(>-|>|\|)?\s*([\s\S]*?)(?=\r?\n[A-Za-z0-9_-]+:|\s*$)/);
  const description = descMatch ? descMatch[2].trim().replace(/\s+/g, " ") : null;
  const descChars = descMatch ? descMatch[2].trim().length : 0;
  if (!description) errors.push("Missing frontmatter 'description'");

  return { name, description, descChars, errors };
}

async function walkFilesStrict(dir) {
  const out = [];
  async function visit(current) {
    const entries = await fs.readdir(current, { withFileTypes: true });
    for (const ent of entries) {
      const full = path.join(current, ent.name);
      if (ent.isSymbolicLink()) {
        throw new Error(`Symbolic link / junction is not allowed inside managed directories: ${full}`);
      }
      if (ent.isDirectory()) {
        await visit(full);
      } else if (ent.isFile()) {
        out.push(full);
      }
    }
  }
  await visit(dir);
  return out;
}

export async function computePackDirSig(packDir) {
  const resolvedRoot = path.resolve(packDir);
  const files = await walkFilesStrict(resolvedRoot);
  const sigLines = await Promise.all(
    files
      .filter((f) => path.basename(f) !== ".vault-managed.json")
      .map(async (f) => {
        const rel = path.relative(resolvedRoot, f).replace(/\\/g, "/").toLowerCase();
        const st = await fs.stat(f);
        return `${rel}|${st.size}|${Math.trunc(st.mtimeMs)}`;
      })
  );
  sigLines.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return sigLines.join("\n");
}

export async function getPackHash(packDir) {
  const resolvedRoot = path.resolve(packDir);
  const files = await walkFilesStrict(resolvedRoot);
  const lines = [];
  for (const f of files) {
    if (path.basename(f) === ".vault-managed.json") continue;
    const rel = path.relative(resolvedRoot, f).replace(/\\/g, "/").toLowerCase();
    const buf = await fs.readFile(f);
    const sha = crypto.createHash("sha256").update(buf).digest("hex").toLowerCase();
    lines.push(`${rel}\n${sha}\n`);
  }
  lines.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return crypto.createHash("sha256").update(lines.join(""), "utf8").digest("hex").toLowerCase();
}

async function isDirectoryEmpty(dirPath) {
  if (!existsSync(dirPath)) return false;
  const entries = await fs.readdir(dirPath);
  return entries.length === 0;
}

function summarizePluginQuick(pluginDir) {
  let displayName = path.basename(pluginDir);
  let description = "";
  const mcpServers = [];
  let validManifest = false;

  const mfPath = path.join(pluginDir, "plugin.json");
  if (existsSync(mfPath)) {
    try {
      const raw = statSync(mfPath);
      if (raw.isFile()) validManifest = true;
    } catch {}
  }

  return { displayName, description, mcpServers, validManifest };
}

export function createVaultCore(options = {}) {
  const defaults = getDefaultPaths();
  const vaultRoot = normalizeFsPath(options.vaultRoot || defaults.vaultRoot);
  const registryPath = options.registryPath
    ? path.resolve(options.registryPath)
    : path.join(vaultRoot, "registry.json");
  const projectsDir = normalizeFsPath(options.projectsDir || defaults.projectsDir);
  const globalPluginsDir = normalizeFsPath(options.globalPluginsDir || defaults.globalPluginsDir);
  const selfPluginRoot = options.selfPluginRoot ? normalizeFsPath(options.selfPluginRoot) : null;
  const selfPluginId = options.selfPluginId || "agy-plugin-vault";

  let writeQueue = Promise.resolve();
  const packInspectCache = new Map();
  let lastCacheStats = { hits: 0, misses: 0 };

  function enqueue(fn) {
    const next = writeQueue.then(fn, fn);
    writeQueue = next.catch(() => {});
    return next;
  }

  async function ensureRegistry() {
    if (!existsSync(vaultRoot)) {
      await fs.mkdir(vaultRoot, { recursive: true });
    }
    if (!existsSync(registryPath)) {
      const initial = {
        version: 1,
        mode: "materialized-copy",
        vaultRoot,
        packs: {},
        workspaces: {},
        customWorkspaces: [],
      };
      await atomicWriteJson(registryPath, initial);
    }
  }

  async function loadRegistry() {
    await ensureRegistry();
    const raw = await readJsonSafe(registryPath);
    const packs = {};
    if (raw.packs && typeof raw.packs === "object") {
      for (const [k, v] of Object.entries(raw.packs)) {
        assertValidPackId(k);
        packs[k] = {
          displayName: String(v?.displayName || k),
          description: String(v?.description || ""),
          presets: Array.isArray(v?.presets) ? v.presets.map(String) : [],
          conflictsWith: Array.isArray(v?.conflictsWith) ? v.conflictsWith.map(String) : [],
        };
      }
    }
    const workspaces = {};
    if (raw.workspaces && typeof raw.workspaces === "object") {
      for (const [k, v] of Object.entries(raw.workspaces)) {
        const list = Array.isArray(v) ? v.map(String).filter(Boolean) : [];
        if (list.length > 0) workspaces[k] = list;
      }
    }
    const customWorkspaces = Array.isArray(raw.customWorkspaces)
      ? raw.customWorkspaces.map((p) => normalizeFsPath(String(p)))
      : [];
    return {
      version: typeof raw.version === "number" ? raw.version : 1,
      mode: String(raw.mode || "materialized-copy"),
      vaultRoot,
      packs,
      workspaces,
      customWorkspaces: Array.from(new Set(customWorkspaces)),
    };
  }

  async function saveRegistry(reg) {
    const sortedWorkspaces = {};
    for (const k of Object.keys(reg.workspaces).sort()) {
      const arr = Array.from(new Set((reg.workspaces[k] || []).map(String).filter(Boolean)));
      if (arr.length > 0) sortedWorkspaces[k] = arr;
    }
    const payload = {
      version: reg.version,
      mode: reg.mode,
      vaultRoot,
      packs: reg.packs,
      workspaces: sortedWorkspaces,
      customWorkspaces: Array.from(new Set(reg.customWorkspaces || [])).sort(),
    };
    await atomicWriteJson(registryPath, payload);
  }

  async function inspectPluginDirMeta(pluginDir) {
    const skills = [];
    let descChars = 0;
    const mcpServers = [];
    const issues = [];
    let displayName = path.basename(pluginDir);
    let description = "";
    let ruleCount = 0;

    const mfPath = path.join(pluginDir, "plugin.json");
    if (!existsSync(mfPath)) {
      issues.push(`Missing plugin.json: ${mfPath}`);
    } else {
      try {
        const mf = await readJsonSafe(mfPath);
        if (!mf.name || !String(mf.name).trim()) {
          issues.push(`${mfPath}: missing 'name' field`);
        }
        if (mf.displayName) displayName = String(mf.displayName);
        if (mf.description) description = String(mf.description);
      } catch (e) {
        issues.push(`${mfPath}: invalid JSON (${e.message})`);
      }
    }

    const mcpPath = path.join(pluginDir, "mcp_config.json");
    if (existsSync(mcpPath)) {
      try {
        const mc = await readJsonSafe(mcpPath);
        if (mc.mcpServers && typeof mc.mcpServers === "object") {
          mcpServers.push(...Object.keys(mc.mcpServers));
        }
      } catch (e) {
        issues.push(`${mcpPath}: invalid JSON (${e.message})`);
      }
    }

    const rulesDir = path.join(pluginDir, "rules");
    if (existsSync(rulesDir)) {
      ruleCount = readdirSync(rulesDir, { withFileTypes: true }).filter(
        (d) => d.isFile() && d.name.toLowerCase().endsWith(".md")
      ).length;
    }

    const skillsDir = path.join(pluginDir, "skills");
    if (existsSync(skillsDir)) {
      const dirs = readdirSync(skillsDir, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
      for (const d of dirs) {
        const sf = path.join(skillsDir, d.name, "SKILL.md");
        if (!existsSync(sf)) continue;
        const text = await fs.readFile(sf, "utf8");
        const parsed = parseSkillFrontmatter(text);
        for (const err of parsed.errors) issues.push(`${sf}: ${err}`);
        descChars += parsed.descChars;
        skills.push({
          dir: d.name,
          name: parsed.name || d.name,
          description: parsed.description || "",
          descChars: parsed.descChars,
        });
      }
    }

    return { displayName, description, skills, descChars, mcpServers, ruleCount, issues };
  }

  async function listGlobalPlugins(reg) {
    if (!existsSync(globalPluginsDir)) return [];
    const entries = readdirSync(globalPluginsDir, { withFileTypes: true })
      .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    const out = [];
    for (const ent of entries) {
      const fullDir = path.join(globalPluginsDir, ent.name);
      if (ent.name === selfPluginId) continue;
      if (selfPluginRoot && sameFsPath(fullDir, selfPluginRoot)) continue;

      let st;
      try {
        st = await fs.lstat(fullDir);
      } catch {
        continue;
      }
      if (!st.isDirectory() && !st.isSymbolicLink()) continue;

      const isSymlink = st.isSymbolicLink();
      if (isSymlink) {
        out.push({
          id: ent.name,
          displayName: ent.name,
          description: "",
          skillCount: 0,
          ruleCount: 0,
          mcpServers: [],
          alreadyInVault: Boolean(reg.packs[ent.name]),
          isSymlink: true,
          validManifest: false,
        });
        continue;
      }

      const quick = summarizePluginQuick(fullDir);
      if (!quick.validManifest) continue;

      const meta = await inspectPluginDirMeta(fullDir);
      out.push({
        id: ent.name,
        displayName: meta.displayName || ent.name,
        description: meta.description || "",
        skillCount: meta.skills.length,
        ruleCount: meta.ruleCount,
        mcpServers: meta.mcpServers,
        alreadyInVault: Boolean(reg.packs[ent.name]),
        isSymlink: false,
        validManifest: true,
      });
    }
    return out;
  }

  async function inspectPacks(reg, forceRehash = false) {
    const result = [];
    let hits = 0;
    let misses = 0;

    for (const [id, meta] of Object.entries(reg.packs)) {
      const dir = path.join(vaultRoot, id);
      const exists = existsSync(dir);

      if (!exists) {
        packInspectCache.delete(dir);
        misses++;
        result.push({
          id,
          displayName: meta.displayName,
          description: meta.description,
          presets: meta.presets,
          conflictsWith: meta.conflictsWith,
          exists: false,
          hash: null,
          skillCount: 0,
          descChars: 0,
          mcpServers: [],
          skills: [],
          issues: [`Missing pack directory in vault: ${dir}`],
        });
        continue;
      }

      let dirSig;
      try {
        await assertNotSymlink(dir);
        dirSig = await computePackDirSig(dir);
      } catch (e) {
        misses++;
        result.push({
          id,
          displayName: meta.displayName,
          description: meta.description,
          presets: meta.presets,
          conflictsWith: meta.conflictsWith,
          exists: true,
          hash: null,
          skillCount: 0,
          descChars: 0,
          mcpServers: [],
          skills: [],
          issues: [e.message],
        });
        continue;
      }

      const cached = packInspectCache.get(dir);
      if (!forceRehash && cached && cached.dirSig === dirSig) {
        hits++;
        result.push({
          id,
          displayName: meta.displayName,
          description: meta.description,
          presets: meta.presets,
          conflictsWith: meta.conflictsWith,
          exists: true,
          hash: cached.hash,
          skillCount: cached.skills.length,
          descChars: cached.descChars,
          mcpServers: cached.mcpServers,
          skills: cached.skills,
          issues: cached.issues,
        });
        continue;
      }

      misses++;
      const parsed = await inspectPluginDirMeta(dir);
      const hash = await getPackHash(dir);
      packInspectCache.set(dir, {
        dirSig,
        hash,
        skills: parsed.skills,
        descChars: parsed.descChars,
        mcpServers: parsed.mcpServers,
        issues: parsed.issues,
      });

      result.push({
        id,
        displayName: meta.displayName,
        description: meta.description,
        presets: meta.presets,
        conflictsWith: meta.conflictsWith,
        exists: true,
        hash,
        skillCount: parsed.skills.length,
        descChars: parsed.descChars,
        mcpServers: parsed.mcpServers,
        skills: parsed.skills,
        issues: parsed.issues,
      });
    }

    lastCacheStats = { hits, misses };
    return result;
  }

  async function inspectWorkspaceFolder(wsPath, packMap) {
    const exists = existsSync(wsPath) && statSync(wsPath).isDirectory();
    const pluginsDir = path.join(wsPath, ".agents", "plugins");
    const mounted = [];
    const unmanagedPlugins = [];

    if (exists && existsSync(pluginsDir)) {
      const dirs = readdirSync(pluginsDir, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
      for (const d of dirs) {
        const fullDir = path.join(pluginsDir, d.name);
        const markerPath = path.join(fullDir, ".vault-managed.json");
        if (!existsSync(markerPath)) {
          unmanagedPlugins.push(d.name);
          continue;
        }
        try {
          const m = await readJsonSafe(markerPath);
          if (!MANAGED_MARKERS.has(m.managedBy)) {
            unmanagedPlugins.push(d.name);
            continue;
          }
          const packMeta = packMap.get(d.name);
          const vaultHash = packMeta ? packMeta.hash : null;
          const drifted = Boolean(vaultHash && m.packHash !== vaultHash);
          mounted.push({
            pack: d.name,
            packHash: m.packHash || "",
            vaultHash,
            syncedAt: m.syncedAt || "",
            drifted,
            validInVault: Boolean(packMeta && packMeta.exists),
          });
        } catch {
          unmanagedPlugins.push(d.name);
        }
      }
    }

    let totalSkills = 0;
    let totalDescChars = 0;
    for (const item of mounted) {
      const pm = packMap.get(item.pack);
      if (pm) {
        totalSkills += pm.skillCount;
        totalDescChars += pm.descChars;
      }
    }

    return {
      exists,
      mounted,
      unmanagedPlugins,
      totalSkills,
      totalDescChars,
    };
  }

  async function discoverWorkspaces(reg, packs) {
    const packMap = new Map(packs.map((p) => [p.id, p]));
    const byKey = new Map();

    if (existsSync(projectsDir)) {
      const files = readdirSync(projectsDir).filter((f) => f.endsWith(".json"));
      for (const f of files) {
        try {
          const pj = await readJsonSafe(path.join(projectsDir, f));
          if (pj.sidecar) continue;
          const resources = pj.projectResources?.resources;
          if (!Array.isArray(resources) || resources.length === 0) continue;
          for (const res of resources) {
            const p = fileUriToFsPath(res.folderUri);
            if (!p) continue;
            const key = process.platform === "win32" ? p.toLowerCase() : p;
            if (!byKey.has(key)) {
              byKey.set(key, {
                path: p,
                name: pj.name || path.basename(p) || p,
                source: "antigravity",
              });
            }
          }
        } catch {
          // Skip malformed project JSON
        }
      }
    }

    for (const cw of reg.customWorkspaces || []) {
      const norm = normalizeFsPath(cw);
      const key = process.platform === "win32" ? norm.toLowerCase() : norm;
      if (!byKey.has(key)) {
        byKey.set(key, {
          path: norm,
          name: path.basename(norm) || norm,
          source: "custom",
        });
      }
    }

    for (const rw of Object.keys(reg.workspaces || {})) {
      const norm = normalizeFsPath(rw);
      const key = process.platform === "win32" ? norm.toLowerCase() : norm;
      if (!byKey.has(key)) {
        byKey.set(key, {
          path: norm,
          name: path.basename(norm) || norm,
          source: "custom",
        });
      }
    }

    const list = [];
    for (const entry of byKey.values()) {
      const info = await inspectWorkspaceFolder(entry.path, packMap);
      list.push({
        path: entry.path,
        name: entry.name,
        source: entry.source,
        ...info,
      });
    }

    list.sort((a, b) => {
      if (a.mounted.length !== b.mounted.length) return b.mounted.length - a.mounted.length;
      if (a.source !== b.source) return a.source === "antigravity" ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

    return list;
  }

  function findRegistryKeyForWorkspace(reg, wsPath) {
    for (const k of Object.keys(reg.workspaces)) {
      if (sameFsPath(k, wsPath)) return k;
    }
    return wsPath;
  }

  async function computeDoctor(reg, packs, workspaces) {
    const packMap = new Map(packs.map((p) => [p.id, p]));
    const issues = [];

    for (const p of packs) {
      for (const i of p.issues) issues.push({ level: "error", scope: p.id, message: i });
    }

    for (const [rw, expectedList] of Object.entries(reg.workspaces)) {
      const ws = workspaces.find((w) => sameFsPath(w.path, rw));
      if (!ws || !ws.exists) {
        issues.push({ level: "error", scope: rw, message: `Registered workspace does not exist: ${rw}` });
        continue;
      }
      const actualNames = ws.mounted.map((m) => m.pack);
      for (const ep of expectedList) {
        if (!actualNames.includes(ep)) {
          issues.push({
            level: "error",
            scope: ws.name,
            message: `Workspace ${ws.path} expects '${ep}', but .agents/plugins/${ep} is missing or unmanaged`,
          });
        }
      }
    }

    for (const ws of workspaces) {
      if (!ws.exists) continue;
      for (const m of ws.mounted) {
        if (m.drifted) {
          issues.push({
            level: "warn",
            scope: ws.name,
            message: `Mounted pack '${m.pack}' in '${ws.name}' is out of sync with vault`,
          });
        }
        const meta = packMap.get(m.pack);
        if (meta) {
          for (const c of meta.conflictsWith) {
            if (ws.mounted.some((other) => other.pack === c)) {
              issues.push({
                level: "warn",
                scope: ws.name,
                message: `Conflicting packs mounted in '${ws.name}': ${m.pack} <-> ${c}`,
              });
            }
          }
        }
      }
    }

    return {
      ok: issues.length === 0,
      issueCount: issues.length,
      errorCount: issues.filter((i) => i.level === "error").length,
      warnCount: issues.filter((i) => i.level === "warn").length,
      issues,
      checkedPacks: packs.length,
      checkedWorkspaces: workspaces.length,
    };
  }

  async function buildState(forceRehash = false) {
    const reg = await loadRegistry();
    const [packs, globalPlugins] = await Promise.all([
      inspectPacks(reg, forceRehash),
      listGlobalPlugins(reg),
    ]);
    const workspaces = await discoverWorkspaces(reg, packs);
    const doctor = await computeDoctor(reg, packs, workspaces);

    const driftedCount = workspaces.reduce(
      (acc, ws) => acc + ws.mounted.filter((m) => m.drifted).length,
      0
    );
    const totalVaultSkills = packs.reduce((acc, p) => acc + p.skillCount, 0);

    return {
      vaultRoot,
      globalPluginsDir,
      packs,
      globalPlugins,
      workspaces,
      doctor,
      summary: {
        totalWorkspaces: workspaces.length,
        mountedWorkspaces: workspaces.filter((w) => w.mounted.length > 0).length,
        totalPacks: packs.length,
        totalGlobalPlugins: globalPlugins.length,
        totalVaultSkills,
        driftedCount,
        issueCount: doctor.issueCount,
        cacheHits: lastCacheStats.hits,
        cacheMisses: lastCacheStats.misses,
      },
    };
  }

  async function copyDirWithHashVerify(sourceDir, targetParentDir, targetName) {
    await fs.mkdir(targetParentDir, { recursive: true });
    const srcHash = await getPackHash(sourceDir);
    const stagingName = `.staging-${targetName}-${process.pid}-${Date.now()}-${Math.random()
      .toString(16)
      .slice(2, 8)}`;
    const stagingDir = path.join(targetParentDir, stagingName);
    const finalDir = path.join(targetParentDir, targetName);

    try {
      await fs.cp(sourceDir, stagingDir, { recursive: true, force: true, verbatimSymlinks: true });
      const stagedHash = await getPackHash(stagingDir);
      if (stagedHash !== srcHash) {
        throw new Error(`Hash mismatch after staging copy (${srcHash} !== ${stagedHash})`);
      }
      await fs.rename(stagingDir, finalDir);
      return { packHash: stagedHash, finalDir };
    } catch (err) {
      await fs.rm(stagingDir, { recursive: true, force: true }).catch(() => {});
      throw err;
    }
  }

  async function copyPackIntoWorkspace(packId, wsPath, force = false) {
    assertValidPackId(packId);
    const srcDir = assertSafeDirectChild(vaultRoot, path.join(vaultRoot, packId));
    if (!existsSync(srcDir)) {
      throw new Error(`Pack not found in vault: ${srcDir}`);
    }
    await assertNotSymlink(srcDir);
    // Hash and inspect all files strictly before touching any existing destination copy.
    const hash = await getPackHash(srcDir);

    const pluginsDir = path.join(wsPath, ".agents", "plugins");
    const dstDir = assertSafeDirectChild(pluginsDir, path.join(pluginsDir, packId));
    const markerPath = path.join(dstDir, ".vault-managed.json");

    if (existsSync(dstDir)) {
      await assertNotSymlink(dstDir);
      let managed = false;
      if (existsSync(markerPath)) {
        try {
          const m = await readJsonSafe(markerPath);
          if (MANAGED_MARKERS.has(m.managedBy)) managed = true;
        } catch {}
      }
      if (!managed && !force) {
        return {
          ok: false,
          code: "UNMANAGED",
          error: `Target exists and is not managed by agy-plugin-vault: ${dstDir}`,
        };
      }
      await fs.rm(dstDir, { recursive: true, force: true });
    }

    await fs.mkdir(pluginsDir, { recursive: true });
    await fs.cp(srcDir, dstDir, { recursive: true, force: true, verbatimSymlinks: true });
    await atomicWriteJson(markerPath, {
      managedBy: "agy-plugin-vault",
      pack: packId,
      sourceVault: vaultRoot,
      packHash: hash,
      syncedAt: new Date().toISOString(),
    });
    return { ok: true, packHash: hash };
  }

  async function unmountPackFromWorkspace(packId, wsPath) {
    assertValidPackId(packId);
    const pluginsDir = path.join(wsPath, ".agents", "plugins");
    const dstDir = assertSafeDirectChild(pluginsDir, path.join(pluginsDir, packId));
    const markerPath = path.join(dstDir, ".vault-managed.json");

    if (existsSync(dstDir)) {
      await assertNotSymlink(dstDir);
      let managed = false;
      if (existsSync(markerPath)) {
        try {
          const m = await readJsonSafe(markerPath);
          if (MANAGED_MARKERS.has(m.managedBy)) managed = true;
        } catch {}
      }
      if (!managed) {
        return {
          ok: false,
          code: "UNMANAGED",
          error: `Refusing to remove unmanaged custom plugin: ${dstDir}`,
        };
      }
      await fs.rm(dstDir, { recursive: true, force: true });
    }

    const agentsDir = path.join(wsPath, ".agents");
    if (await isDirectoryEmpty(pluginsDir)) {
      await fs.rmdir(pluginsDir);
    }
    if (await isDirectoryEmpty(agentsDir)) {
      await fs.rmdir(agentsDir);
    }
    return { ok: true };
  }

  async function syncRegistryForWorkspace(reg, wsPath) {
    const packMap = new Map(Object.keys(reg.packs).map((id) => [id, { exists: true, hash: null }]));
    const info = await inspectWorkspaceFolder(wsPath, packMap);
    const key = findRegistryKeyForWorkspace(reg, wsPath);
    const names = info.mounted.map((m) => m.pack);
    if (names.length > 0) {
      reg.workspaces[key] = names;
    } else {
      delete reg.workspaces[key];
    }
  }

  return {
    getPackHash,
    getState: ({ forceRehash = false } = {}) => buildState(Boolean(forceRehash)),

    togglePack: ({ workspace, pack, enabled, force = false }) =>
      enqueue(async () => {
        assertValidPackId(pack);
        const wsPath = normalizeFsPath(workspace);
        if (!existsSync(wsPath) || !statSync(wsPath).isDirectory()) {
          return { ok: false, code: "MISSING_WORKSPACE", error: `Workspace directory does not exist: ${wsPath}`, state: await buildState() };
        }
        const reg = await loadRegistry();
        if (!reg.packs[pack]) {
          return { ok: false, code: "UNKNOWN_PACK", error: `Unknown vault pack: ${pack}`, state: await buildState() };
        }

        if (enabled) {
          const packMap = new Map(Object.keys(reg.packs).map((id) => [id, { exists: true, hash: null }]));
          const currentInfo = await inspectWorkspaceFolder(wsPath, packMap);
          const currentNames = currentInfo.mounted.map((m) => m.pack);
          const conflicts = (reg.packs[pack].conflictsWith || []).filter((c) => currentNames.includes(c));
          if (conflicts.length > 0 && !force) {
            return {
              ok: false,
              code: "CONFLICT",
              error: `'${pack}' conflicts with active pack(s): ${conflicts.join(", ")}`,
              conflict: {
                workspace: wsPath,
                pack,
                packDisplayName: reg.packs[pack].displayName,
                conflictingPacks: conflicts.map((c) => ({
                  id: c,
                  displayName: reg.packs[c]?.displayName || c,
                })),
              },
              state: await buildState(),
            };
          }
          const res = await copyPackIntoWorkspace(pack, wsPath, force);
          if (!res.ok) return { ...res, state: await buildState() };
          await syncRegistryForWorkspace(reg, wsPath);
          await saveRegistry(reg);
          return {
            ok: true,
            message: `Enabled '${reg.packs[pack].displayName}' in ${path.basename(wsPath)}`,
            state: await buildState(),
          };
        } else {
          const res = await unmountPackFromWorkspace(pack, wsPath);
          if (!res.ok) return { ...res, state: await buildState() };
          await syncRegistryForWorkspace(reg, wsPath);
          await saveRegistry(reg);
          return {
            ok: true,
            message: `Disabled '${reg.packs[pack].displayName}' in ${path.basename(wsPath)}`,
            state: await buildState(),
          };
        }
      }),

    switchConflict: ({ workspace, mountPack, unmountPacks }) =>
      enqueue(async () => {
        assertValidPackId(mountPack);
        const wsPath = normalizeFsPath(workspace);
        const reg = await loadRegistry();
        if (!reg.packs[mountPack]) {
          return { ok: false, code: "UNKNOWN_PACK", error: `Unknown pack: ${mountPack}`, state: await buildState() };
        }
        for (const up of unmountPacks || []) {
          assertValidPackId(up);
          const ures = await unmountPackFromWorkspace(up, wsPath);
          if (!ures.ok) {
            await syncRegistryForWorkspace(reg, wsPath);
            await saveRegistry(reg);
            return { ...ures, state: await buildState() };
          }
        }
        const mres = await copyPackIntoWorkspace(mountPack, wsPath, false);
        if (!mres.ok) {
          await syncRegistryForWorkspace(reg, wsPath);
          await saveRegistry(reg);
          return { ...mres, state: await buildState() };
        }
        await syncRegistryForWorkspace(reg, wsPath);
        await saveRegistry(reg);
        return {
          ok: true,
          message: `Switched to '${reg.packs[mountPack].displayName}'`,
          state: await buildState(),
        };
      }),

    unmountAll: ({ workspace }) =>
      enqueue(async () => {
        const wsPath = normalizeFsPath(workspace);
        if (!existsSync(wsPath) || !statSync(wsPath).isDirectory()) {
          return { ok: false, code: "MISSING_WORKSPACE", error: `Workspace does not exist: ${wsPath}`, state: await buildState() };
        }
        const reg = await loadRegistry();
        const packMap = new Map(Object.keys(reg.packs).map((id) => [id, { exists: true, hash: null }]));
        const info = await inspectWorkspaceFolder(wsPath, packMap);
        const removedPacks = [];
        for (const m of info.mounted) {
          const res = await unmountPackFromWorkspace(m.pack, wsPath);
          if (!res.ok) {
            await syncRegistryForWorkspace(reg, wsPath);
            await saveRegistry(reg);
            return { ...res, state: await buildState() };
          }
          removedPacks.push(m.pack);
        }
        await syncRegistryForWorkspace(reg, wsPath);
        await saveRegistry(reg);
        return {
          ok: true,
          removedCount: removedPacks.length,
          removedPacks,
          message:
            removedPacks.length > 0
              ? `Cleared ${removedPacks.length} managed pack(s) from ${path.basename(wsPath)}`
              : "No managed packs active in this workspace",
          state: await buildState(),
        };
      }),

    sync: ({ workspace = "" } = {}) =>
      enqueue(async () => {
        const reg = await loadRegistry();
        const packs = await inspectPacks(reg, true);
        const packMap = new Map(packs.map((p) => [p.id, p]));
        const workspaces = await discoverWorkspaces(reg, packs);
        const targets = workspace
          ? workspaces.filter((w) => sameFsPath(w.path, normalizeFsPath(workspace)))
          : workspaces;

        let syncedCount = 0;
        const details = [];
        for (const ws of targets) {
          if (!ws.exists) continue;
          for (const m of ws.mounted) {
            const pm = packMap.get(m.pack);
            if (!pm || !pm.exists) continue;
            if (m.drifted || !m.packHash) {
              await copyPackIntoWorkspace(m.pack, ws.path, false);
              await syncRegistryForWorkspace(reg, ws.path);
              syncedCount++;
              details.push(`${ws.name}:${m.pack}`);
            }
          }
        }
        await saveRegistry(reg);
        return {
          ok: true,
          syncedCount,
          details,
          message: syncedCount > 0 ? `Synced ${syncedCount} pack instance(s)` : "All mounted packs are up to date",
          state: await buildState(),
        };
      }),

    addWorkspace: ({ path: inputPath }) =>
      enqueue(async () => {
        const wsPath = normalizeFsPath(inputPath);
        if (!existsSync(wsPath) || !statSync(wsPath).isDirectory()) {
          return { ok: false, code: "MISSING_WORKSPACE", error: `Directory does not exist: ${wsPath}`, state: await buildState() };
        }
        const reg = await loadRegistry();
        const packs = await inspectPacks(reg);
        const existing = await discoverWorkspaces(reg, packs);
        if (existing.some((w) => sameFsPath(w.path, wsPath))) {
          return { ok: true, alreadyExists: true, workspacePath: wsPath, message: "Workspace is already listed", state: await buildState() };
        }
        reg.customWorkspaces = reg.customWorkspaces || [];
        reg.customWorkspaces.push(wsPath);
        await saveRegistry(reg);
        return {
          ok: true,
          workspacePath: wsPath,
          message: `Added workspace '${path.basename(wsPath) || wsPath}'`,
          state: await buildState(),
        };
      }),

    removeWorkspace: ({ path: inputPath }) =>
      enqueue(async () => {
        const wsPath = normalizeFsPath(inputPath);
        const reg = await loadRegistry();
        const packs = await inspectPacks(reg);
        const packMap = new Map(packs.map((p) => [p.id, p]));
        const info = await inspectWorkspaceFolder(wsPath, packMap);
        if (info.mounted.length > 0) {
          return {
            ok: false,
            code: "HAS_MOUNTED_PACKS",
            error: `Unmount active packs (${info.mounted.map((m) => m.pack).join(", ")}) before removing`,
            state: await buildState(),
          };
        }
        const before = (reg.customWorkspaces || []).length;
        reg.customWorkspaces = (reg.customWorkspaces || []).filter((p) => !sameFsPath(p, wsPath));
        if (reg.customWorkspaces.length === before) {
          return {
            ok: false,
            code: "NOT_CUSTOM",
            error: "Auto-discovered Antigravity workspaces cannot be removed from the list",
            state: await buildState(),
          };
        }
        await saveRegistry(reg);
        return {
          ok: true,
          message: `Removed '${path.basename(wsPath) || wsPath}' from list`,
          state: await buildState(),
        };
      }),

    migrateGlobalToVault: ({ pluginId, mode = "move", conflictsWith = [], presets = [] }) =>
      enqueue(async () => {
        assertValidPackId(pluginId);
        if (pluginId === selfPluginId) {
          return { ok: false, code: "CANNOT_MIGRATE_SELF", error: "Cannot migrate agy-plugin-vault itself", state: await buildState() };
        }
        const sourceDir = assertSafeDirectChild(globalPluginsDir, path.join(globalPluginsDir, pluginId));
        if (selfPluginRoot && sameFsPath(sourceDir, selfPluginRoot)) {
          return { ok: false, code: "CANNOT_MIGRATE_SELF", error: "Cannot migrate self plugin directory", state: await buildState() };
        }
        if (!existsSync(sourceDir)) {
          return { ok: false, code: "NOT_FOUND", error: `Global plugin not found: ${pluginId}`, state: await buildState() };
        }
        await assertNotSymlink(sourceDir);

        const reg = await loadRegistry();
        const vaultDir = assertSafeDirectChild(vaultRoot, path.join(vaultRoot, pluginId));
        if (reg.packs[pluginId] || existsSync(vaultDir)) {
          return { ok: false, code: "ALREADY_IN_VAULT", error: `'${pluginId}' already exists in Plugin Vault`, state: await buildState() };
        }

        const parsed = await inspectPluginDirMeta(sourceDir);
        await copyDirWithHashVerify(sourceDir, vaultRoot, pluginId);

        const cleanConflicts = (conflictsWith || []).filter((c) => c !== pluginId && Boolean(reg.packs[c]));
        reg.packs[pluginId] = {
          displayName: parsed.displayName || pluginId,
          description: parsed.description || "",
          presets: Array.isArray(presets) ? presets.map(String).filter(Boolean) : [],
          conflictsWith: cleanConflicts,
        };
        for (const c of cleanConflicts) {
          if (!reg.packs[c].conflictsWith.includes(pluginId)) {
            reg.packs[c].conflictsWith.push(pluginId);
          }
        }
        await saveRegistry(reg);

        if (mode === "move") {
          await assertSafeDirectChild(globalPluginsDir, sourceDir);
          await assertNotSymlink(sourceDir);
          await fs.rm(sourceDir, { recursive: true, force: true });
        }

        return {
          ok: true,
          packId: pluginId,
          mode,
          message: mode === "move" ? `Moved '${pluginId}' from global plugins into Vault` : `Copied '${pluginId}' into Vault`,
          state: await buildState(true),
        };
      }),

    restoreVaultToGlobal: ({ packId, removeFromVault = false }) =>
      enqueue(async () => {
        assertValidPackId(packId);
        const reg = await loadRegistry();
        const vaultDir = assertSafeDirectChild(vaultRoot, path.join(vaultRoot, packId));
        if (!reg.packs[packId] || !existsSync(vaultDir)) {
          return { ok: false, code: "NOT_FOUND", error: `Pack not found in vault: ${packId}`, state: await buildState() };
        }
        await assertNotSymlink(vaultDir);

        const globalTarget = assertSafeDirectChild(globalPluginsDir, path.join(globalPluginsDir, packId));
        if (existsSync(globalTarget)) {
          return { ok: false, code: "ALREADY_IN_GLOBAL", error: `Global plugin '${packId}' already exists`, state: await buildState() };
        }

        if (removeFromVault) {
          const packs = await inspectPacks(reg);
          const workspaces = await discoverWorkspaces(reg, packs);
          const stillMounted = workspaces.filter((w) => w.mounted.some((m) => m.pack === packId)).map((w) => w.name);
          if (stillMounted.length > 0) {
            return {
              ok: false,
              code: "STILL_MOUNTED",
              error: `Cannot remove from vault while mounted in: ${stillMounted.join(", ")}`,
              state: await buildState(),
            };
          }
        }

        await copyDirWithHashVerify(vaultDir, globalPluginsDir, packId);

        if (removeFromVault) {
          await assertSafeDirectChild(vaultRoot, vaultDir);
          await assertNotSymlink(vaultDir);
          await fs.rm(vaultDir, { recursive: true, force: true });
          delete reg.packs[packId];
          for (const p of Object.values(reg.packs)) {
            p.conflictsWith = (p.conflictsWith || []).filter((c) => c !== packId);
          }
          packInspectCache.delete(vaultDir);
          await saveRegistry(reg);
        }

        return {
          ok: true,
          packId,
          removedFromVault: removeFromVault,
          message: removeFromVault ? `Restored '${packId}' to global and removed from Vault` : `Copied '${packId}' back to global plugins`,
          state: await buildState(true),
        };
      }),

    importLocalPack: ({ sourcePath, packId = "" }) =>
      enqueue(async () => {
        const src = normalizeFsPath(sourcePath);
        if (!existsSync(src)) {
          return { ok: false, code: "NOT_FOUND", error: `Source folder not found: ${src}`, state: await buildState() };
        }
        const st = await assertNotSymlink(src);
        if (!st.isDirectory()) {
          return { ok: false, code: "NOT_DIRECTORY", error: `Source path is not a directory: ${src}`, state: await buildState() };
        }
        const relToVault = path.relative(src, vaultRoot);
        if (sameFsPath(src, vaultRoot) || (relToVault && !relToVault.startsWith("..") && !path.isAbsolute(relToVault))) {
          return {
            ok: false,
            code: "UNSAFE_SOURCE",
            error: `Source folder must not be or contain the Vault directory: ${src}`,
            state: await buildState(),
          };
        }

        const mfPath = path.join(src, "plugin.json");
        if (!existsSync(mfPath)) {
          return { ok: false, code: "MISSING_MANIFEST", error: `Source folder must contain plugin.json: ${src}`, state: await buildState() };
        }
        let mf;
        try {
          mf = await readJsonSafe(mfPath);
        } catch (e) {
          return { ok: false, code: "INVALID_MANIFEST", error: `Invalid plugin.json: ${e.message}`, state: await buildState() };
        }

        const resolvedId = assertValidPackId(String(packId || mf.name || path.basename(src)).trim());
        const reg = await loadRegistry();
        const dstDir = assertSafeDirectChild(vaultRoot, path.join(vaultRoot, resolvedId));
        if (reg.packs[resolvedId] || existsSync(dstDir)) {
          return { ok: false, code: "ALREADY_IN_VAULT", error: `'${resolvedId}' already exists in Vault`, state: await buildState() };
        }

        const parsed = await inspectPluginDirMeta(src);
        await copyDirWithHashVerify(src, vaultRoot, resolvedId);
        reg.packs[resolvedId] = {
          displayName: parsed.displayName || resolvedId,
          description: parsed.description || "",
          presets: [],
          conflictsWith: [],
        };
        await saveRegistry(reg);

        return {
          ok: true,
          packId: resolvedId,
          message: `Imported '${resolvedId}' into Plugin Vault`,
          state: await buildState(true),
        };
      }),

    updatePackMeta: ({ packId, conflictsWith, presets }) =>
      enqueue(async () => {
        assertValidPackId(packId);
        const reg = await loadRegistry();
        if (!reg.packs[packId]) {
          return { ok: false, code: "UNKNOWN_PACK", error: `Unknown pack: ${packId}`, state: await buildState() };
        }
        if (Array.isArray(presets)) {
          reg.packs[packId].presets = Array.from(new Set(presets.map(String).map((s) => s.trim()).filter(Boolean)));
        }
        if (Array.isArray(conflictsWith)) {
          const validConflicts = Array.from(
            new Set(conflictsWith.map(String).filter((c) => c !== packId && Boolean(reg.packs[c])))
          );
          reg.packs[packId].conflictsWith = validConflicts;
          // Maintain symmetric mutual exclusion across all packs
          for (const [otherId, otherMeta] of Object.entries(reg.packs)) {
            if (otherId === packId) continue;
            const list = new Set(otherMeta.conflictsWith || []);
            if (validConflicts.includes(otherId)) list.add(packId);
            else list.delete(packId);
            otherMeta.conflictsWith = Array.from(list);
          }
        }
        await saveRegistry(reg);
        return {
          ok: true,
          message: `Updated metadata for '${reg.packs[packId].displayName}'`,
          state: await buildState(),
        };
      }),

    doctor: async () => {
      const state = await buildState(true);
      return { ok: state.doctor.ok, doctor: state.doctor, state };
    },
  };
}
