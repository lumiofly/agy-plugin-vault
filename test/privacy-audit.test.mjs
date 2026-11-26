import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SKIP_DIRS = new Set(["node_modules", ".git", "coverage", ".tmp"]);
const TEXT_EXTS = new Set([".js", ".mjs", ".ts", ".css", ".html", ".json", ".md", ".svg", ".txt", ".yml", ".yaml"]);

const FORBIDDEN_PATTERNS = [
  {
    label: "local Windows user home path",
    re: /[A-Za-z]:[\\/]+Users[\\/]+(?!alice|bob|your|user|example|<)[^\\/\s"'`]+/i,
  },
  {
    label: "local POSIX user home path",
    re: /(?:^|[\s"'`(])\/(?:Users|home)\/(?!alice|bob|your|user|example|<)[a-zA-Z0-9._-]+(?:\/|[\s"'`)])/i,
  },
  {
    label: "API token prefix",
    re: new RegExp(
      "\\b(?:" +
        ["gh" + "p_", "github_" + "pat_", "s" + "k-", "AI" + "za"]
          .map((prefix) => `${prefix}[A-Za-z0-9_-]{20,}`)
          .join("|") +
        ")\\b"
    ),
  },
  {
    label: "private key header",
    re: new RegExp("BEGIN (?:RSA |EC |OPENSSH )?" + "PRIVATE KEY"),
  },
  {
    label: "CSRF header name",
    re: new RegExp("x-codeium-" + "csrf-token", "i"),
  },
  {
    label: "third-party npm mirror registry URL",
    re: new RegExp("registry\\.npm" + "mirror\\.com", "i"),
  },
  {
    label: "unresolved repository URL placeholder",
    re: new RegExp("<repository-" + "url>|<仓库" + "地址>"),
  },
];

async function collectRepoFiles(dir) {
  const out = [];
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const ent of entries) {
    if (SKIP_DIRS.has(ent.name)) continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      out.push(...(await collectRepoFiles(full)));
    } else if (ent.isFile()) {
      const ext = path.extname(ent.name).toLowerCase();
      if (TEXT_EXTS.has(ext) || ent.name === "LICENSE") {
        out.push(full);
      }
    }
  }
  return out;
}

test("Privacy, secret, mirror, and CSP audit: repository passes with zero exclusions", async () => {
  const files = await collectRepoFiles(repoRoot);
  const violations = [];
  for (const file of files) {
    const rel = path.relative(repoRoot, file).replace(/\\/g, "/");
    const content = await fs.readFile(file, "utf8");
    for (const rule of FORBIDDEN_PATTERNS) {
      const m = content.match(rule.re);
      if (m) {
        violations.push(`${rel} matched [${rule.label}]: ${JSON.stringify(m[0])}`);
      }
    }
  }
  assert.deepEqual(violations, [], `Privacy/release hygiene violations found:\n${violations.join("\n")}`);

  const appHtmlPath = path.join(repoRoot, "dist", "app.html");
  if (existsSync(appHtmlPath)) {
    const html = await fs.readFile(appHtmlPath, "utf8");
    assert.equal(
      /<(script|link)\b[^>]+(src|href)\s*=\s*['"]?https?:/i.test(html),
      false,
      "dist/app.html must not contain external http(s) script or link tags"
    );
  }
});
