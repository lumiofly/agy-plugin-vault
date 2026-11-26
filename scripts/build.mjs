import esbuild from "esbuild";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "dist");
await fs.mkdir(outDir, { recursive: true });

// 1. Build single-file CSP-safe UI HTML
const [cssText, uiResult] = await Promise.all([
  fs.readFile(path.join(root, "src", "ui", "styles.css"), "utf8"),
  esbuild.build({
    entryPoints: [path.join(root, "src", "ui", "main.ts")],
    bundle: true,
    write: false,
    format: "iife",
    platform: "browser",
    target: ["es2022"],
    minify: true,
  }),
]);

const safeCss = cssText.replace(/<\/style>/gi, "<\\/style>");
const safeJs = uiResult.outputFiles[0].text.replace(/<\/script>/gi, "<\\/script>");

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Plugin Vault</title>
<style>${safeCss}</style>
</head>
<body>
<div id="app"></div>
<script>${safeJs}</script>
</body>
</html>
`;

if (/<(script|link)\b[^>]+(src|href)\s*=\s*['"]?https?:/i.test(html)) {
  throw new Error("Build failed: external http(s) script/link tag violates MCP App CSP");
}
const htmlBytes = Buffer.byteLength(html, "utf8");
if (htmlBytes >= 1024 * 1024) {
  throw new Error(`Build failed: dist/app.html exceeds 1 MiB (${htmlBytes} bytes)`);
}
await fs.writeFile(path.join(outDir, "app.html"), html, "utf8");

// 2. Build zero-dependency ESM MCP server bundle
const serverOut = path.join(outDir, "server.mjs");
await esbuild.build({
  entryPoints: [path.join(root, "src", "server.mjs")],
  outfile: serverOut,
  bundle: true,
  format: "esm",
  platform: "node",
  target: ["node20"],
  minify: false,
  banner: {
    js: 'import { createRequire as __vaultCreateRequire } from "node:module"; const require = __vaultCreateRequire(import.meta.url);',
  },
});

const serverBytes = (await fs.stat(serverOut)).size;
console.log(`Built dist/app.html (${(htmlBytes / 1024).toFixed(1)} KB)`);
console.log(`Built dist/server.mjs (${(serverBytes / 1024).toFixed(1)} KB)`);
