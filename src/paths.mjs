import fs from "node:fs/promises";
import path from "node:path";

const PACK_ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/;
const WIN_RESERVED_RE = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;

export function stripOuterQuotes(input) {
  const s = String(input || "").trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.slice(1, -1).trim();
  }
  return s;
}

export function normalizeFsPath(inputPath, platform = process.platform) {
  const cleaned = stripOuterQuotes(inputPath);
  if (!cleaned) throw new Error("Workspace path must not be empty");
  const mod = platform === "win32" ? path.win32 : path.posix;
  let full = mod.resolve(cleaned);
  if (platform === "win32") {
    if (full.length > 3) {
      full = full.replace(/[\\/]+$/, "");
    }
    if (/^[a-z]:/.test(full)) {
      full = full[0].toUpperCase() + full.slice(1);
    }
  } else if (full.length > 1) {
    full = full.replace(/\/+$/, "");
  }
  return full;
}

export function fileUriToFsPath(uri, platform = process.platform) {
  if (!uri || typeof uri !== "string" || !uri.startsWith("file://")) return null;
  let rest;
  try {
    rest = decodeURIComponent(uri.slice("file://".length));
    if (rest.startsWith("localhost/")) rest = rest.slice("localhost".length);
  } catch {
    return null;
  }
  if (platform === "win32") {
    rest = rest.replace(/^\/+/, "").replace(/\//g, "\\");
    if (!/^[a-zA-Z]:/.test(rest)) return null;
    return normalizeFsPath(rest, "win32");
  }
  if (!rest.startsWith("/")) rest = "/" + rest;
  return normalizeFsPath(rest, "posix");
}

export function sameFsPath(a, b, platform = process.platform) {
  if (platform === "win32") {
    return String(a || "").toLowerCase() === String(b || "").toLowerCase();
  }
  return String(a || "") === String(b || "");
}

export function assertValidPackId(packId) {
  if (typeof packId !== "string" || !packId || !PACK_ID_RE.test(packId)) {
    throw new Error(`Invalid plugin ID '${packId}': must match ${PACK_ID_RE.source}`);
  }
  if (packId === "." || packId === ".." || WIN_RESERVED_RE.test(packId)) {
    throw new Error(`Invalid or reserved plugin ID '${packId}'`);
  }
  return packId;
}

export function assertSafeDirectChild(parentDir, childPath, platform = process.platform) {
  const mod = platform === "win32" ? path.win32 : path.posix;
  const normParent = normalizeFsPath(parentDir, platform);
  const normChild = normalizeFsPath(childPath, platform);
  if (sameFsPath(normParent, normChild, platform)) {
    throw new Error(`Unsafe path target equals parent directory: ${normChild}`);
  }
  const actualParent = normalizeFsPath(mod.dirname(normChild), platform);
  if (!sameFsPath(actualParent, normParent, platform)) {
    throw new Error(`Unsafe path traversal detected: ${normChild} is not a direct child of ${normParent}`);
  }
  const base = mod.basename(normChild);
  if (!base || base === "." || base === "..") {
    throw new Error(`Invalid child directory name: ${base}`);
  }
  return normChild;
}

export async function assertNotSymlink(targetPath) {
  const st = await fs.lstat(targetPath);
  if (st.isSymbolicLink()) {
    throw new Error(`Refusing symbolic link / junction: ${targetPath}`);
  }
  return st;
}

export async function atomicWriteJson(filePath, data) {
  const dir = path.dirname(filePath);
  await fs.mkdir(dir, { recursive: true });
  const tmpName = `.${path.basename(filePath)}.tmp-${process.pid}-${Date.now()}-${Math.random()
    .toString(16)
    .slice(2, 8)}`;
  const tmpPath = path.join(dir, tmpName);
  const body = JSON.stringify(data, null, 2) + "\n";
  try {
    await fs.writeFile(tmpPath, body, "utf8");
    await fs.rename(tmpPath, filePath);
  } catch (err) {
    await fs.rm(tmpPath, { force: true }).catch(() => {});
    throw err;
  }
}
