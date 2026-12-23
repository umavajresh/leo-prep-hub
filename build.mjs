/* Zero-dependency pure-Node bundler for LEO Prep Hub.
 * Bundles MIT-licensed Skulpt 1.2.0 (Python 3 runtime) + maple artwork + app modules
 * into a single completely self-contained offline HTML file with zero CDN requests.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const css = readFileSync(path.join(root, "src/styles.css"), "utf8");

// Strip ES module import/export lines cleanly so all modules share one scoped IIFE.
function stripEsm(code) {
  return code
    .replace(/^import\s+[\s\S]*?from\s+["'][^"']+["'];?\s*$/gm, "")
    .replace(/^export\s+(?=(?:async\s+)?(?:function|const|let|var|class)\b)/gm, "");
}

function loadVendorScript(rel) {
  return readFileSync(path.join(root, rel), "utf8")
    .replace(/^\/\/# sourceMappingURL=.*$/gm, "")
    .replace(/<\/script>/gi, "<\\/script>");
}

const skulptJs = loadVendorScript("vendor/skulpt/skulpt.min.js");
const skulptStdlibJs = loadVendorScript("vendor/skulpt/skulpt-stdlib.js");

const goalSakuraB64 = readFileSync(path.join(root, "assets/goal25-sakura.jpg")).toString("base64");
const goalBattleB64 = readFileSync(path.join(root, "assets/goal25-battle.jpg")).toString("base64");
const goalAssetsJs = `const GOAL25_ASSETS = {\n  sakura: "data:image/jpeg;base64,${goalSakuraB64}",\n  battle: "data:image/jpeg;base64,${goalBattleB64}",\n};\n`;

const orderedFiles = [
  "src/lib/core.js",
  "src/lib/maple.js",
  "src/lib/python.js",
  "src/lib/jsrunner.js",
  "src/lib/editor.js",
  "src/lib/arena.js",
  "src/lib/placement.js",
  "src/data/resources.js",
  "src/data/blueprints.js",
  "src/data/assessments.js",
  "src/data/coding.js",
  "src/data/starters.js",
  "src/data/approaches.js",
  "src/data/cheatsheets.js",
  "src/data/daily.js",
  "src/app.js",
];

const bundleJs =
  "(() => {\n\"use strict\";\n" +
  goalAssetsJs + "\n" +
  orderedFiles
    .map((rel) => `/* === ${rel} === */\n` + stripEsm(readFileSync(path.join(root, rel), "utf8")))
    .join("\n\n") +
  "\n})();\n";

const html = `<!doctype html>
<html lang="en" data-theme="sakura">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>LEO — One-Stop Placement &amp; Exam Prep Hub</title>
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%23FFE6EC'/%3E%3Cpath d='M5 24 L13 11 L18 18 L22 13 L28 24 Z' fill='%23A83257'/%3E%3Ccircle cx='9.5' cy='9.5' r='3' fill='%23D46A8B'/%3E%3C/svg%3E" />
  <script>(function(){try{var s=JSON.parse(localStorage.getItem('leo.prephub.v1')||'{}');var t=s.theme;if(t==='dark')t='battle';if(t==='light')t='sakura';if(t==='sakura'||t==='battle'||t==='midnight'){document.documentElement.dataset.theme=t;}}catch(e){}})();</script>
  <style>
${css}
  </style>
</head>
<body>
  <div id="app"></div>
  <script>
${skulptJs}
  </script>
  <script>
${skulptStdlibJs}
  </script>
  <script>
${bundleJs.replace(/<\/script>/gi, "<\\/script>")}
  </script>
</body>
</html>
`;

const distDir = path.join(root, "dist");
mkdirSync(distDir, { recursive: true });
const outLocal = path.join(distDir, "LEO-Prep-Hub.html");
writeFileSync(outLocal, html, "utf8");

if (process.argv[2]) {
  writeFileSync(process.argv[2], html, "utf8");
  console.log(`Built standalone HTML (${Math.round(html.length / 1024)} KB) -> ${outLocal} and ${process.argv[2]}`);
} else {
  console.log(`Built standalone HTML (${Math.round(html.length / 1024)} KB) -> ${outLocal}`);
}
