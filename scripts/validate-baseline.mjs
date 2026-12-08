import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { spawnSync } from "node:child_process";

const root = process.cwd();
const required = [
  "apps-script/Code.gs",
  "apps-script/Index.html",
  "apps-script/appsscript.json",
  "assets/index-D9wqGt8m.js",
  "assets/index-CqK05b1a.css",
  "assets/miami/manifest.json",
  "assets/miami/map.json"
];

function fail(message) {
  console.error("FAIL:", message);
  process.exitCode = 1;
}
function syntax(label, source) {
  const result = spawnSync(process.execPath, ["--check"], { input: source, encoding: "utf8" });
  if (result.status !== 0) fail("JavaScript syntax failed: " + label + "\n" + result.stderr);
  else console.log("OK syntax:", label);
}

for (const file of required) {
  try { await stat(path.join(root, file)); console.log("OK required:", file); }
  catch { fail("Missing required file: " + file); }
}

const code = await readFile(path.join(root, "apps-script/Code.gs"), "utf8");
syntax("Apps Script Code.gs", code);
if (!/function doGet\s*\(/.test(code)) fail("Code.gs must expose doGet().");
if (/ALLOWED_PARENT_ORIGINS|parentOrigin|github\.io|pages\.github/i.test(code)) {
  fail("Apps Script entry point still contains the retired external-parent bridge.");
}

const html = await readFile(path.join(root, "apps-script/Index.html"), "utf8");
const scripts = [...html.matchAll(/<script(?:\\s[^>]*)?>([\\s\\S]*?)<\\/script>/gi)];
if (!scripts.length) fail("Index.html must contain its local compatibility diagnostics.");
for (let i = 0; i < scripts.length; i++) syntax("Index.html inline script " + (i + 1), scripts[i][1]);
if (/https?:\\/\\//i.test(html)) fail("Apps Script shell must not load external runtime resources.");

try {
  JSON.parse(await readFile(path.join(root, "apps-script/appsscript.json"), "utf8"));
  console.log("OK JSON: apps-script/appsscript.json");
} catch (error) { fail("Invalid appsscript.json: " + error.message); }

if (process.exitCode) {
  console.error("Apps Script shell validation FAILED.");
} else {
  console.log("Apps Script shell validation PASSED. This is static validation only; it does not deploy or run the web app.");
}
