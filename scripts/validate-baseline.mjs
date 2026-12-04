import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { spawnSync } from "node:child_process";

const root = process.cwd();
const required = [
  "index.html",
  ".nojekyll",
  "integration/config.js",
  "integration/bridge.js",
  "integration/cloud-client.js",
  "scripts/test-bridge.mjs",
  "scripts/test-cloud-client.mjs",
  "apps-script/Code.gs",
  "apps-script/Database.gs",
  "apps-script/Accounts.gs",
  "apps-script/PlayerData.gs",
  "apps-script/Bridge.html",
  "apps-script/appsscript.json",
  "assets/index-D9wqGt8m.js",
  "assets/index-CqK05b1a.css",
  "assets/city-Cwog6g1X.js",
  "assets/elevated-DSxnYlI1.js",
  "assets/data-BShRbP5B.js",
  "assets/devProvider-BNdltIcC.js",
  "assets/miami/manifest.json",
  "assets/miami/map.json",
  "assets/miami/roadgraph.json",
  "assets/miami/tiles.bundle.json",
];

function fail(message) {
  console.error("FAIL:", message);
  process.exitCode = 1;
}

function checkJsSyntax(label, code) {
  const result = spawnSync(process.execPath, ["--check"], {
    input: code,
    encoding: "utf8"
  });
  if (result.status !== 0) {
    fail(\`JavaScript syntax failed: \${label}\\n\${result.stderr}\`);
  } else {
    console.log("OK syntax:", label);
  }
}

for (const relative of required) {
  try {
    await stat(path.join(root, relative));
    console.log("OK required:", relative);
  } catch {
    fail(\`Missing required file: \${relative}\`);
  }
}

const html = await readFile(path.join(root, "index.html"), "utf8");
for (const match of html.matchAll(/(?:src|href)=["']([^"']+)["']/g)) {
  const value = match[1];
  if (/^(https?:|data:|#|\\/\\/)/i.test(value)) continue;
  const local = value.split(/[?#]/, 1)[0];
  if (!local) continue;
  try {
    await stat(path.join(root, local));
    console.log("OK local HTML reference:", local);
  } catch {
    fail(\`HTML references a missing local file: \${local}\`);
  }
}

const assets = path.join(root, "assets");
async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const all = [];
  for (const entry of entries) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) all.push(...await walk(absolute));
    else all.push(absolute);
  }
  return all;
}

const allAssets = await walk(assets);
const jsFiles = allAssets.filter(file => file.endsWith(".js"));
const jsonFiles = allAssets.filter(file => file.endsWith(".json"));

for (const file of jsFiles) {
  const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
  if (result.status !== 0) {
    fail(\`JavaScript syntax failed: \${path.relative(root, file)}\\n\${result.stderr}\`);
  }
}
console.log(\`Checked \${jsFiles.length} original asset JavaScript files.\`);

for (const relative of [
  "integration/config.js",
  "integration/bridge.js",
  "integration/cloud-client.js"
]) {
  checkJsSyntax(relative, await readFile(path.join(root, relative), "utf8"));
}

for (const relative of [
  "apps-script/Code.gs",
  "apps-script/Database.gs",
  "apps-script/Accounts.gs",
  "apps-script/PlayerData.gs"
]) {
  checkJsSyntax(relative, await readFile(path.join(root, relative), "utf8"));
}

const bridgeHtml = await readFile(path.join(root, "apps-script/Bridge.html"), "utf8");
const scriptMatch = bridgeHtml.match(/<script>([\\s\\S]*?)<\\/script>/i);
if (!scriptMatch) {
  fail("Apps Script Bridge.html does not contain its client script.");
} else {
  const bridgeScript = scriptMatch[1].replace(
    /<\\?!=\\s*parentOriginJson\\s*\\?>/g,
    '"https://korkibrawli.github.io"'
  );
  checkJsSyntax("apps-script/Bridge.html client script", bridgeScript);
}

for (const relative of [
  "assets/miami/manifest.json",
  "assets/miami/map.json",
  "assets/miami/roadgraph.json",
  "assets/miami/tiles.bundle.json",
  "apps-script/appsscript.json"
]) {
  try {
    JSON.parse(await readFile(path.join(root, relative), "utf8"));
  } catch (error) {
    fail(\`Invalid JSON: \${relative} — \${error.message}\`);
  }
}
for (const file of jsonFiles) {
  try {
    JSON.parse(await readFile(file, "utf8"));
  } catch (error) {
    fail(\`Invalid JSON: \${path.relative(root, file)} — \${error.message}\`);
  }
}
console.log(\`Parsed \${jsonFiles.length + 5} original and Apps Script JSON files.\`);

if (process.exitCode) {
  console.error("Baseline validation FAILED.");
} else {
  console.log("Baseline validation PASSED. This check does not publish the site.");
}
